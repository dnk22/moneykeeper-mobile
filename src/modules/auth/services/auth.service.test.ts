import { getAuth } from '@react-native-firebase/auth';
import { getDatabase } from '@react-native-firebase/database';
import { PROFILE_READ_TIMEOUT_MS } from 'core/firebase/read-session-data';
import defaultSettings from 'modules/settings/constants/settings.defaults';
import { fireBaseAuthService } from './auth.service';

// Avoid loading app configuration (which has no Jest environment), while exercising both clients.
jest.mock('core/firebase/config', () => ({
  FB_PATH: { USERS: 'users', USER_PROFILE: 'profile', SETTINGS: 'settings' },
}));
jest.mock('@react-native-firebase/auth', () => {
  let currentUid: string | null = 'synthetic-user';
  const readCurrentUser = jest.fn();
  const auth = {
    get currentUser() {
      readCurrentUser();
      return currentUid ? { uid: currentUid } : null;
    },
    setCurrentUid(uid: string | null) {
      currentUid = uid;
    },
    readCurrentUser,
    signInWithEmailAndPassword: jest.fn(),
    createUserWithEmailAndPassword: jest.fn(),
  };
  return { getAuth: jest.fn(() => auth) };
});
jest.mock('@react-native-firebase/database', () => {
  const once = jest.fn();
  const set = jest.fn();
  const update = jest.fn();
  const database = {
    ref: jest.fn(() => ({ once, set, update })),
    once,
    set,
    update,
    setPersistenceEnabled: jest.fn(),
  };
  return { getDatabase: jest.fn(() => database) };
});

interface Snapshot {
  val: () => unknown;
}

interface AuthFixture {
  setCurrentUid: (uid: string | null) => void;
  readCurrentUser: jest.Mock<void, []>;
  signInWithEmailAndPassword: jest.Mock<Promise<unknown>, [string, string]>;
  createUserWithEmailAndPassword: jest.Mock<Promise<unknown>, [string, string]>;
}

interface DatabaseFixture {
  ref: jest.Mock<unknown, [string]>;
  once: jest.Mock<Promise<Snapshot>, [string]>;
  set: jest.Mock<Promise<void>, [object]>;
  update: jest.Mock<Promise<void>, [object]>;
  setPersistenceEnabled: jest.Mock<void, [boolean]>;
}

const authMock = jest.requireMock<{ getAuth: jest.Mock<AuthFixture> }>(
  '@react-native-firebase/auth',
);
const databaseMock = jest.requireMock<{ getDatabase: jest.Mock<DatabaseFixture> }>(
  '@react-native-firebase/database',
);
const auth = authMock.getAuth.mock.results[0].value;
const database = databaseMock.getDatabase.mock.results[0].value;
const credentials = {
  email: 'synthetic@example.test',
  password: 'synthetic-test-password',
};
const registration = { ...credentials, displayName: 'Synthetic User' };
const uid = 'synthetic-user';
const profilePath = `users/${uid}/profile`;
const settingsPath = `users/${uid}/settings`;
const credential = { user: { uid, updateProfile: jest.fn() } };

beforeEach(() => {
  auth.setCurrentUid(uid);
  auth.readCurrentUser.mockReset();
  auth.signInWithEmailAndPassword.mockReset();
  auth.createUserWithEmailAndPassword.mockReset();
  credential.user.updateProfile.mockReset();
  database.ref.mockClear();
  database.once.mockReset();
  database.set.mockReset();
  database.update.mockReset();
});

it('creates one SDK auth and database client with the same persistence flag', () => {
  expect(getAuth).toHaveBeenCalledTimes(1);
  expect(getDatabase).toHaveBeenCalledTimes(1);
  expect(database.setPersistenceEnabled.mock.calls).toEqual([[false]]);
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
  database.once.mockImplementation(async () => {
    trace.push('profile');
    return { val: () => ({ isOnboarded: '1' }) };
  });

  await expect(fireBaseAuthService.signInWithEmailAndPassword(credentials)).resolves.toEqual({
    data: { isOnBoard: true, uid },
    error: null,
  });
  expect(auth.signInWithEmailAndPassword).toHaveBeenCalledWith(
    credentials.email,
    credentials.password,
  );
  expect(database.ref.mock.calls).toEqual([[profilePath]]);
  expect(database.once.mock.calls).toEqual([['value']]);
  expect(trace).toEqual(['credential', 'identity', 'identity', 'profile', 'identity']);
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
  database.once.mockResolvedValue({ val: () => value });

  await expect(fireBaseAuthService.signInWithEmailAndPassword(credentials)).resolves.toMatchObject({
    data: null,
    error: { code },
  });
});

it('preserves the login response when the profile read fails', async () => {
  auth.signInWithEmailAndPassword.mockImplementation(async () => credential);
  database.once.mockRejectedValue({ code: 'database/permission-denied', message: 'fixture' });

  await expect(fireBaseAuthService.signInWithEmailAndPassword(credentials)).resolves.toMatchObject({
    data: null,
    error: { code: 'database/permission-denied', message: 'Đã có lỗi xảy ra khi đăng nhập' },
  });
});

it('times out an unresolved profile read without treating the session as onboarded', async () => {
  jest.useFakeTimers();
  try {
    auth.signInWithEmailAndPassword.mockImplementation(async () => credential);
    database.once.mockReturnValue(new Promise(() => {}));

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
    database.once.mockImplementation(async () => {
      auth.setCurrentUid('other-fixture');
      return { val: () => ({ isOnboarded: true }) };
    });

    await expect(
      fireBaseAuthService.signInWithEmailAndPassword(credentials),
    ).resolves.toMatchObject({
      data: null,
      error: { code: 'auth/session-changed' },
    });
    expect(database.once).toHaveBeenCalledTimes(timing === 'before profile read' ? 0 : 1);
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
  credential.user.updateProfile.mockImplementation(async () => runStage('displayName'));
  database.set.mockImplementation(async () => runStage('profile'));
  database.once.mockImplementation(async () => {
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
  expect(credential.user.updateProfile.mock.calls).toEqual([
    [{ displayName: registration.displayName }],
  ]);
  expect(database.ref.mock.calls).toEqual([[profilePath], [settingsPath], [settingsPath]]);
  expect(database.set.mock.calls).toEqual([
    [
      {
        email: registration.email,
        displayName: registration.displayName,
        isOnboarded: false,
        createdAt: expect.any(Number),
        updatedAt: expect.any(Number),
      },
    ],
  ]);
  expect(database.update.mock.calls).toEqual([[defaultSettings]]);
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
  expect(database.ref.mock.calls).toEqual([[profilePath]]);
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
