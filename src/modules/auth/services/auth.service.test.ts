import { getApp } from '@react-native-firebase/app';
import { getAuth } from '@react-native-firebase/auth';
import { getDatabase } from '@react-native-firebase/database';
import { PROFILE_READ_TIMEOUT_MS } from 'core/firebase/shared/firebase.timeout';
import defaultSettings from 'modules/settings/constants/settings.defaults';
import { fireBaseAuthService } from './auth.service';

jest.mock('@react-native-firebase/app', () => ({ getApp: jest.fn(() => ({ name: '[DEFAULT]' })) }));
jest.mock('@react-native-firebase/auth', () => {
  let currentUid: string | null = 'synthetic-user';
  const readCurrentUser = jest.fn();
  return {
    getAuth: jest.fn(() => ({
      get currentUser() {
        readCurrentUser();
        return currentUid ? { uid: currentUid } : null;
      },
    })),
    setCurrentUid: (uid: string | null) => {
      currentUid = uid;
    },
    readCurrentUser,
    onAuthStateChanged: jest.fn(() => jest.fn()),
    signInWithEmailAndPassword: jest.fn(),
    createUserWithEmailAndPassword: jest.fn(),
    updateProfile: jest.fn(),
  };
});
jest.mock('@react-native-firebase/database', () => ({
  getDatabase: jest.fn(() => ({ name: 'database' })),
  ref: jest.fn((_db, path) => path),
  get: jest.fn(),
  set: jest.fn(),
  update: jest.fn(),
}));

interface AuthFixture {
  setCurrentUid: (uid: string | null) => void;
  readCurrentUser: jest.Mock<void, []>;
  signInWithEmailAndPassword: jest.Mock<Promise<unknown>>;
  createUserWithEmailAndPassword: jest.Mock<Promise<unknown>>;
  updateProfile: jest.Mock<Promise<unknown>>;
}

interface DatabaseFixture {
  ref: jest.Mock;
  get: jest.Mock<Promise<{ val: () => unknown }>>;
  set: jest.Mock<Promise<void>>;
  update: jest.Mock<Promise<void>>;
}

const auth = jest.requireMock<AuthFixture>('@react-native-firebase/auth');
const database = jest.requireMock<DatabaseFixture>('@react-native-firebase/database');
const credentials = {
  email: 'synthetic@example.test',
  password: 'synthetic-test-password',
};
const registration = { ...credentials, displayName: 'Synthetic User' };
const uid = 'synthetic-user';
const profilePath = `users/${uid}/profile`;
const settingsPath = `users/${uid}/settings`;
const credential = { user: { uid } };

beforeEach(() => {
  auth.setCurrentUid(uid);
  auth.readCurrentUser.mockReset();
  auth.signInWithEmailAndPassword.mockReset();
  auth.createUserWithEmailAndPassword.mockReset();
  auth.updateProfile.mockReset();
  database.ref.mockClear();
  database.get.mockReset();
  database.set.mockReset();
  database.update.mockReset();
});

it('checks the UID before and after the profile read during login', async () => {
  const trace: string[] = [];
  auth.signInWithEmailAndPassword.mockImplementation(async () => {
    trace.push('credential');
    return credential;
  });
  auth.readCurrentUser.mockImplementation(() => {
    trace.push('identity');
  });
  database.get.mockImplementation(async () => {
    trace.push('profile');
    return { val: () => ({ isOnboarded: '1' }) };
  });

  await expect(fireBaseAuthService.signInWithEmailAndPassword(credentials)).resolves.toEqual({
    data: { isOnBoard: true, uid },
    error: null,
  });
  expect(auth.signInWithEmailAndPassword).toHaveBeenCalledWith(
    jest.mocked(getAuth).mock.results[0].value,
    credentials.email,
    credentials.password,
  );
  expect(database.ref.mock.calls).toEqual([
    [jest.mocked(getDatabase).mock.results[0].value, profilePath],
  ]);
  expect(database.get.mock.calls).toEqual([[profilePath]]);
  expect(trace).toEqual([
    'credential',
    'identity',
    'identity',
    'identity',
    'profile',
    'identity',
    'identity',
  ]);
});

it('shares one native default app across the lazily initialized auth and database clients', async () => {
  auth.signInWithEmailAndPassword.mockResolvedValue(credential);
  database.get.mockResolvedValue({ val: () => ({ isOnboarded: true }) });
  await fireBaseAuthService.signInWithEmailAndPassword(credentials);
  const app = jest.mocked(getApp).mock.results[0].value;
  expect(getAuth).toHaveBeenCalledTimes(1);
  expect(getAuth).toHaveBeenCalledWith(app);
  expect(getDatabase).toHaveBeenCalledTimes(1);
  expect(getDatabase).toHaveBeenCalledWith(app);
});

it('returns the existing credential error without reading the database', async () => {
  auth.signInWithEmailAndPassword.mockRejectedValue({ code: 'wrong-password' });

  await expect(fireBaseAuthService.signInWithEmailAndPassword(credentials)).resolves.toMatchObject({
    data: null,
    error: { code: 'wrong-password', message: 'Mật khẩu không chính xác. Vui lòng thử lại.' },
  });
  expect(database.ref).not.toHaveBeenCalled();
});

it.each([
  { value: null, code: 'profile/not-found' },
  { value: { isOnboarded: 'unknown' }, code: 'profile/invalid-onboarding' },
])('does not accept a missing or invalid profile ($code)', async ({ value, code }) => {
  auth.signInWithEmailAndPassword.mockImplementation(async () => credential);
  database.get.mockResolvedValue({ val: () => value });

  await expect(fireBaseAuthService.signInWithEmailAndPassword(credentials)).resolves.toMatchObject({
    data: null,
    error: { code },
  });
});

it('preserves the login response when the profile read fails', async () => {
  auth.signInWithEmailAndPassword.mockImplementation(async () => credential);
  database.get.mockRejectedValue({ code: 'database/permission-denied', message: 'fixture' });

  await expect(fireBaseAuthService.signInWithEmailAndPassword(credentials)).resolves.toMatchObject({
    data: null,
    error: { code: 'database/permission-denied', message: 'Đã có lỗi xảy ra khi đăng nhập' },
  });
});

it('times out an unresolved profile read without treating the session as onboarded', async () => {
  jest.useFakeTimers();
  try {
    auth.signInWithEmailAndPassword.mockImplementation(async () => credential);
    database.get.mockReturnValue(new Promise(() => {}));

    const login = fireBaseAuthService.signInWithEmailAndPassword(credentials);
    await jest.advanceTimersByTimeAsync(PROFILE_READ_TIMEOUT_MS);
    await expect(login).resolves.toMatchObject({
      data: null,
      error: { code: 'session/read-timeout' },
    });
  } finally {
    jest.useRealTimers();
  }
});

it.each(['before profile read', 'after profile read'])(
  'rejects a changed login identity %s',
  async (timing) => {
    auth.signInWithEmailAndPassword.mockImplementation(async () => credential);
    if (timing === 'before profile read') auth.setCurrentUid('other-fixture');
    database.get.mockImplementation(async () => {
      auth.setCurrentUid('other-fixture');
      return { val: () => ({ isOnboarded: true }) };
    });

    await expect(
      fireBaseAuthService.signInWithEmailAndPassword(credentials),
    ).resolves.toMatchObject({
      data: null,
      error: { code: 'auth/session-changed' },
    });
    expect(database.get).toHaveBeenCalledTimes(timing === 'before profile read' ? 0 : 1);
  },
);

function mockProvisioning(failure?: string) {
  const stages: string[] = [];
  const runStage = (stage: string) => {
    stages.push(stage);
    if (stage === failure) throw new Error('fixture provisioning failure');
  };

  auth.createUserWithEmailAndPassword.mockImplementation(async () => {
    runStage('credential');
    return credential;
  });
  auth.updateProfile.mockImplementation(async () => runStage('displayName'));
  database.set.mockImplementation(async () => runStage('profile'));
  database.get.mockImplementation(async () => {
    runStage('settings read');
    return { val: () => null };
  });
  database.update.mockImplementation(async () => runStage('settings write'));
  return stages;
}

it('provisions the existing profile and settings payloads in order', async () => {
  const stages = mockProvisioning();
  await expect(fireBaseAuthService.signUpWithEmailAndPassword(registration)).resolves.toEqual({
    data: credential,
    error: null,
  });

  expect(stages).toEqual([
    'credential',
    'displayName',
    'profile',
    'settings read',
    'settings write',
  ]);
  expect(auth.updateProfile.mock.calls).toEqual([
    [credential.user, { displayName: registration.displayName }],
  ]);
  expect(database.ref.mock.calls).toEqual(
    [profilePath, settingsPath, settingsPath].map((path) => [
      jest.mocked(getDatabase).mock.results[0].value,
      path,
    ]),
  );
  expect(database.set.mock.calls).toEqual([
    [
      profilePath,
      {
        email: registration.email,
        displayName: registration.displayName,
        isOnboarded: false,
        createdAt: expect.any(Number),
        updatedAt: expect.any(Number),
      },
    ],
  ]);
  expect(database.update.mock.calls).toEqual([[settingsPath, defaultSettings]]);
});

it('stops provisioning when the UID changes after the profile write', async () => {
  mockProvisioning();
  database.set.mockImplementation(async () => auth.setCurrentUid('other-fixture'));

  await expect(fireBaseAuthService.signUpWithEmailAndPassword(registration)).resolves.toMatchObject(
    {
      data: null,
      error: { code: 'auth/session-changed' },
    },
  );
  expect(database.ref.mock.calls).toEqual([
    [jest.mocked(getDatabase).mock.results[0].value, profilePath],
  ]);
  expect(database.update).not.toHaveBeenCalled();
});

it.each<[string, string[]]>([
  ['credential', ['credential']],
  ['displayName', ['credential', 'displayName']],
  ['profile', ['credential', 'displayName', 'profile']],
  ['settings read', ['credential', 'displayName', 'profile', 'settings read']],
  ['settings write', ['credential', 'displayName', 'profile', 'settings read', 'settings write']],
])('returns the same failure contract when signup fails at %s', async (failure, expectedStages) => {
  const stages = mockProvisioning(failure);
  await expect(fireBaseAuthService.signUpWithEmailAndPassword(registration)).resolves.toMatchObject(
    {
      data: null,
      error: { code: 'unknown', message: 'Đã có lỗi xảy ra khi đăng ký' },
    },
  );
  expect(stages).toEqual(expectedStages);
});
