import * as firebaseAuthClient from 'core/firebase/auth/auth.client';
import { AuthSession } from './auth-session';
import { fireBaseAuthService } from 'modules/auth/services/auth.service';
import { userService } from 'modules/auth/repositories/remote/user-profile.repository';
import { appSettingsFb } from 'modules/settings/repositories/remote/settings.repository';
import { updateOnboardingSettings } from 'modules/settings/services/onboarding-settings.service';
import { markUserAsOnboarded } from 'modules/auth/services/user-profile.service';
import { updateCategoriesConfig } from 'modules/settings/services/settings.service';
import { isAuthStorageReady, useAuthStore } from 'modules/auth/store';
import { MMKV_KEY } from 'core/storage';
import { useSettingsStore } from 'modules/settings/store';
import { useAppStore } from 'app/store/app.store';
import { resetUserState } from 'app/store/reset-user-state';
import initializeAppData, {
  hasLocalData,
  restoreCategoryMapping,
} from 'app/bootstrap/initialize-app-data';
import { initializeDatabase } from 'core/database/client/database.client';
import { clearDatabase } from 'core/database/operations/database.cleanup';
import { FirebaseError } from 'core/firebase';
import { showToast } from 'ui/utils/toast';

type FakeStorage = {
  values: Map<string, string>;
  failRead: boolean;
  rejectWrite?: (value: string) => boolean;
};

jest.mock('react-native-mmkv', () => {
  const storage: FakeStorage = { values: new Map(), failRead: false };
  return {
    storage,
    createMMKV: () => ({
      contains: (key: string) => storage.values.has(key),
      getString: (key: string) => {
        if (key === 'moneykeeper:auth' && storage.failRead)
          throw new Error('synthetic read failed');
        return storage.values.get(key);
      },
      set: (key: string, value: string) => {
        if (key === 'moneykeeper:auth' && storage.rejectWrite?.(value)) {
          throw new Error('synthetic write failed');
        }
        storage.values.set(key, value);
      },
      remove: (key: string) => storage.values.delete(key),
    }),
  };
});
jest.mock('core/firebase/auth/auth.client', () => ({
  getCurrentUser: jest.fn(),
  onAuthStateChanged: jest.fn(),
}));
jest.mock('modules/auth/services/auth.service', () => ({
  fireBaseAuthService: {
    signInWithEmailAndPassword: jest.fn(),
    signUpWithEmailAndPassword: jest.fn(),
    signOut: jest.fn(),
  },
}));
jest.mock('modules/auth/repositories/remote/user-profile.repository', () => ({
  userService: { getUserProfile: jest.fn() },
}));
jest.mock('modules/settings/repositories/remote/settings.repository', () => ({
  appSettingsFb: { updateSettings: jest.fn() },
}));
jest.mock('core/firebase/database/database.paths', () => ({
  FB_PATH: { SETTINGS_CHILD: { CATEGORIES: 'categories' } },
}));
jest.mock('modules/settings/services/onboarding-settings.service', () => ({
  updateOnboardingSettings: jest.fn(async () => ({ success: true })),
}));
jest.mock('modules/auth/services/user-profile.service', () => ({
  markUserAsOnboarded: jest.fn(async () => ({ success: true })),
}));
jest.mock('core/database/client/database.client', () => ({ initializeDatabase: jest.fn() }));
jest.mock('core/database/operations/database.cleanup', () => ({ clearDatabase: jest.fn() }));
jest.mock('ui/utils/toast', () => ({ showToast: jest.fn() }));
jest.mock('app/bootstrap/initialize-app-data', () => ({
  __esModule: true,
  default: jest.fn(),
  hasLocalData: jest.fn(),
  restoreCategoryMapping: jest.fn(),
}));

const { storage } = jest.requireMock<{ storage: FakeStorage }>('react-native-mmkv');
const databaseId = '123456789abcdef0123456789abcdef0';
const authClient = jest.mocked(firebaseAuthClient);
const firebase = jest.mocked(fireBaseAuthService);
const profile = jest.mocked(userService.getUserProfile);
const init = jest.mocked(initializeAppData);
const occupied = jest.mocked(hasLocalData);
let activeUid: string | null;
let emit: (user: { uid: string } | null) => void;
const afterQueue = () => new Promise<void>((resolve) => setImmediate(resolve));
let stop: () => void;
let session: AuthSession;
const toast = jest.mocked(showToast);
const user = (uid: string) =>
  ({ uid } as NonNullable<ReturnType<typeof authClient.getCurrentUser>>);

function changeIdentity(uid: string | null) {
  activeUid = uid;
  emit(uid ? { uid } : null);
}
function ready(uid: string) {
  useAuthStore.getState().setLocalData({ userId: uid, databaseId, isReady: true });
  useAuthStore.getState().setOnboarding({ userId: uid, isCompleted: true });
  useSettingsStore.setState({ ownerId: uid });
}
function profileFor(isOnboarded: boolean) {
  return { isOnboarded, email: null, createdAt: 0, updatedAt: 0 };
}

beforeEach(() => {
  jest.resetAllMocks();
  resetUserState();
  useAppStore.getState().resetApp();
  activeUid = null;
  authClient.getCurrentUser.mockImplementation(() => (activeUid ? user(activeUid) : null));
  authClient.onAuthStateChanged.mockImplementation((listener) => {
    emit = (value) => listener(value ? user(value.uid) : null);
    return jest.fn();
  });
  occupied.mockResolvedValue(false);
  jest.mocked(initializeDatabase).mockResolvedValue(databaseId);
  profile.mockResolvedValue(profileFor(true));
  init.mockResolvedValue(undefined);
  jest.mocked(restoreCategoryMapping).mockResolvedValue(undefined);
  jest.mocked(clearDatabase).mockResolvedValue(undefined);
  firebase.signOut.mockImplementation(async () => {
    changeIdentity(null);
    return { data: null, error: null };
  });
  session = new AuthSession();
  stop = session.start();
});
afterEach(async () => {
  stop?.();
  storage.failRead = false;
  storage.rejectWrite = undefined;
  if (!isAuthStorageReady()) {
    // Replace only our synthetic fixture with a valid envelope, then verify it.
    storage.values.set(
      MMKV_KEY.AUTH,
      JSON.stringify({ state: { onboarding: null, localData: null }, version: 1 }),
    );
    await useAuthStore.persist.rehydrate();
  }
});

it('waits for the first callback and resumes the same ready owner offline', async () => {
  ready('A');
  expect(useAuthStore.getState().status).toBe('initializing');
  changeIdentity('A');
  await afterQueue();
  expect(profile).not.toHaveBeenCalled();
  expect(init).not.toHaveBeenCalled();
  expect(useAuthStore.getState()).toMatchObject({ status: 'authenticated', userId: 'A' });
  expect(useAppStore.getState().appLoading).toBe(false);
});

it('gates Main during login and retries after failed initialization and restart', async () => {
  changeIdentity(null);
  await afterQueue();
  init.mockRejectedValueOnce(new Error('offline'));
  firebase.signInWithEmailAndPassword.mockImplementation(async () => {
    changeIdentity('A');
    expect(useAuthStore.getState().status).toBe('authenticating');
    return { data: { isOnBoard: true, uid: 'A' }, error: null };
  });
  await session.appLogin({ email: 'synthetic@example.test', password: 'synthetic' });
  expect(useAuthStore.getState()).toMatchObject({
    status: 'unauthenticated',
    localData: { userId: 'A', isReady: false },
  });
  expect(useAppStore.getState().appLoading).toBe(false);
  expect(activeUid).toBeNull();
  expect(clearDatabase).not.toHaveBeenCalled();
  stop();
  session = new AuthSession();
  stop = session.start();
  changeIdentity('A');
  await afterQueue();
  expect(init).toHaveBeenCalledTimes(2);
  expect(useAuthStore.getState()).toMatchObject({
    status: 'authenticated',
    localData: { userId: 'A', isReady: true },
  });
});

it('invalidates stale initialization and refuses another UID while the data is owned', async () => {
  let release: () => void = () => {};
  init.mockImplementationOnce(async (guard) => {
    await new Promise<void>((resolve) => {
      release = resolve;
    });
    guard();
  });
  changeIdentity('A');
  await afterQueue();
  changeIdentity('B');
  release();
  await afterQueue();
  expect(init).toHaveBeenCalledTimes(1);
  expect(useAuthStore.getState()).toMatchObject({
    status: 'unauthenticated',
    localData: { userId: 'A', isReady: false },
  });
  expect(clearDatabase).not.toHaveBeenCalled();
  expect(toast).toHaveBeenLastCalledWith(
    expect.objectContaining({ text2: expect.stringContaining('xác minh') }),
  );
});

it('refuses a populated unowned database without initializing or clearing it', async () => {
  occupied.mockResolvedValue(true);
  changeIdentity('A');
  await afterQueue();
  expect(useAuthStore.getState().status).toBe('unauthenticated');
  expect(init).not.toHaveBeenCalled();
  expect(clearDatabase).not.toHaveBeenCalled();
});

it('keeps navigation gated if explicit sign-out fails after database cleanup', async () => {
  ready('A');
  changeIdentity('A');
  await afterQueue();
  firebase.signOut.mockResolvedValue({ data: null, error: new FirebaseError('test', 'failed') });
  await session.appLogout();
  expect(clearDatabase).toHaveBeenCalledTimes(1);
  expect(useAuthStore.getState()).toMatchObject({
    status: 'unauthenticated',
    localData: { userId: 'A', cleanupPending: true, dataCleared: true },
  });
  expect(useAppStore.getState().appLoading).toBe(false);
  expect(toast).toHaveBeenLastCalledWith(
    expect.objectContaining({ text2: expect.stringContaining('Đăng xuất') }),
  );
  stop();
  session = new AuthSession();
  stop = session.start();
  changeIdentity('A');
  await afterQueue();
  expect(useAuthStore.getState().status).toBe('unauthenticated');
  expect(init).not.toHaveBeenCalled();
  firebase.signOut.mockImplementationOnce(async () => {
    changeIdentity(null);
    return { data: null, error: null };
  });
  firebase.signInWithEmailAndPassword.mockImplementationOnce(async () => {
    changeIdentity('A');
    return { data: { isOnBoard: true, uid: 'A' }, error: null };
  });
  await session.appLogin({ email: 'synthetic@example.test', password: 'synthetic' });
  expect(clearDatabase).toHaveBeenCalledTimes(1);
  expect(useAuthStore.getState()).toMatchObject({
    status: 'authenticated',
    localData: { userId: 'A', isReady: true },
  });
});

it('applies category preferences only when the cloud write succeeds for the active session', async () => {
  ready('A');
  changeIdentity('A');
  await afterQueue();
  const write = jest.mocked(appSettingsFb.updateSettings);
  write.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(undefined);
  await expect(updateCategoriesConfig({ quickSelectBy: 'lastUseAt' })).rejects.toThrow('offline');
  expect(useSettingsStore.getState().settings.categories.quickSelectBy).toBe('useCount');
  await updateCategoriesConfig({ quickSelectBy: 'lastUseAt' });
  expect(useSettingsStore.getState().settings.categories.quickSelectBy).toBe('lastUseAt');
});

it('keeps failed credentials unauthenticated and sends successful signup to onboarding', async () => {
  changeIdentity(null);
  await afterQueue();
  firebase.signInWithEmailAndPassword.mockResolvedValue({
    data: null,
    error: new FirebaseError('test', 'wrong credentials'),
  });
  await session.appLogin({ email: 'synthetic@example.test', password: 'synthetic' });
  expect(useAuthStore.getState().status).toBe('unauthenticated');
  firebase.signUpWithEmailAndPassword.mockImplementation(async () => {
    changeIdentity('B');
    return {
      data: { user: user('B') } as NonNullable<
        Awaited<ReturnType<typeof firebase.signUpWithEmailAndPassword>>['data']
      >,
      error: null,
    };
  });
  await session.appSignup({
    displayName: 'Synthetic',
    email: 'synthetic@example.test',
    password: 'synthetic',
  });
  expect(useAuthStore.getState()).toMatchObject({
    status: 'authenticated',
    userId: 'B',
    onboarding: { userId: 'B', isCompleted: false },
    localData: { userId: 'B', isReady: false },
  });
  expect(init).not.toHaveBeenCalled();
});

it('releases bootstrap loading if an unresolved offline profile read times out', async () => {
  jest.useFakeTimers();
  try {
    profile.mockImplementationOnce(() => new Promise(() => {}));
    changeIdentity('A');
    await jest.advanceTimersByTimeAsync(30000);
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(useAppStore.getState().appLoading).toBe(false);
    expect(init).not.toHaveBeenCalled();
    expect(toast).toHaveBeenLastCalledWith(
      expect.objectContaining({ text2: expect.stringContaining('Firebase không phản hồi') }),
    );
  } finally {
    jest.useRealTimers();
  }
});

it('holds Main until onboarding settings, cloud completion and local initialization succeed', async () => {
  const steps: string[] = [];
  jest.mocked(updateOnboardingSettings).mockImplementation(async () => {
    steps.push('settings');
    return { success: true };
  });
  jest.mocked(markUserAsOnboarded).mockImplementation(async () => {
    steps.push('cloud');
    return { success: true };
  });
  init.mockImplementationOnce(async () => {
    steps.push('local');
    expect(useAuthStore.getState().onboarding?.isCompleted).toBe(false);
    expect(useAppStore.getState().appLoading).toBe(true);
    throw new Error('local database unavailable');
  });
  profile.mockResolvedValueOnce(profileFor(false));
  changeIdentity('A');
  await afterQueue();
  await session.completeOnboarding();
  expect(steps).toEqual(['settings', 'cloud', 'local']);
  expect(useAuthStore.getState()).toMatchObject({
    status: 'unauthenticated',
    onboarding: { isCompleted: false },
    localData: { isReady: false },
  });
  firebase.signInWithEmailAndPassword.mockImplementationOnce(async () => {
    changeIdentity('A');
    return { data: { isOnBoard: true, uid: 'A' }, error: null };
  });
  await session.appLogin({ email: 'synthetic@example.test', password: 'synthetic' });
  expect(useAuthStore.getState()).toMatchObject({
    status: 'authenticated',
    onboarding: { isCompleted: true },
    localData: { isReady: true },
  });
});

it('exposes the failing bootstrap stage without exposing the underlying payload', async () => {
  occupied.mockRejectedValueOnce(new Error('private diagnostic details'));
  changeIdentity('A');
  await afterQueue();
  expect(useAuthStore.getState().status).toBe('unauthenticated');
  expect(toast).toHaveBeenLastCalledWith(
    expect.objectContaining({ text2: expect.stringContaining('Kiểm tra dữ liệu trên thiết bị') }),
  );
  expect(toast.mock.lastCall?.[0].text2).not.toContain('private diagnostic details');
  expect(init).not.toHaveBeenCalled();
  expect(clearDatabase).not.toHaveBeenCalled();
});

it('normalizes an existing profile with a numeric onboarding flag', async () => {
  profile.mockResolvedValueOnce({
    ...profileFor(true),
    isOnboarded: 1 as unknown as boolean,
  });
  changeIdentity('A');
  await afterQueue();
  expect(init).toHaveBeenCalledTimes(1);
  expect(useAuthStore.getState()).toMatchObject({
    status: 'authenticated',
    onboarding: { isCompleted: true },
  });
});

it('reports a missing profile without claiming database ownership', async () => {
  profile.mockResolvedValueOnce(null);
  changeIdentity('A');
  await afterQueue();
  expect(toast).toHaveBeenLastCalledWith(
    expect.objectContaining({ text2: expect.stringContaining('Không tìm thấy hồ sơ') }),
  );
  expect(init).not.toHaveBeenCalled();
  expect(useAuthStore.getState().localData).toBeNull();
});

it('reports permission errors on the explicit login path', async () => {
  changeIdentity(null);
  await afterQueue();
  firebase.signInWithEmailAndPassword.mockImplementationOnce(async () => {
    changeIdentity('A');
    return {
      data: null,
      error: new FirebaseError('database/permission-denied', 'private details'),
    };
  });
  await session.appLogin({ email: 'synthetic@example.test', password: 'synthetic' });
  expect(toast).toHaveBeenLastCalledWith(
    expect.objectContaining({ text2: expect.stringContaining('Firebase từ chối quyền đọc hồ sơ') }),
  );
  expect(init).not.toHaveBeenCalled();
});

it('keeps session recovery and feedback when a sanitized diagnostic sink fails', async () => {
  const canary = 'SYNTHETIC_PRIVATE_PROFILE';
  const failure = new FirebaseError('database/permission-denied', canary, 'database', 'readUser');
  profile.mockRejectedValueOnce(failure);
  const info = jest.spyOn(console, 'info').mockImplementation(() => {
    throw new Error('synthetic console failure');
  });
  try {
    changeIdentity('A');
    await afterQueue();

    expect(info.mock.calls).toEqual([
      [
        'warn',
        'auth.session.failed',
        {
          stage: 'profile',
          source: 'firebase',
          category: 'permission',
          code: 'database/permission-denied',
          service: 'database',
          operation: 'readUser',
        },
      ],
    ]);
    expect(profile).toHaveBeenCalledTimes(1);
    expect(firebase.signOut).toHaveBeenCalledTimes(1);
    expect(initializeDatabase).not.toHaveBeenCalled();
    expect(clearDatabase).not.toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(useAppStore.getState().appLoading).toBe(false);
    expect(toast).toHaveBeenLastCalledWith(
      expect.objectContaining({ text2: expect.stringContaining('Firebase từ chối quyền đọc hồ sơ') }),
    );
    expect(JSON.stringify(toast.mock.calls)).not.toContain(canary);
  } finally {
    info.mockRestore();
  }
});

it('returns to login even if failed initialization cannot sign out, and retries sign-out before credentials', async () => {
  init.mockRejectedValueOnce(new Error('offline'));
  firebase.signOut.mockResolvedValueOnce({
    data: null,
    error: new FirebaseError('test', 'failed'),
  });
  changeIdentity('A');
  await afterQueue();
  expect(useAuthStore.getState().status).toBe('unauthenticated');
  expect(useAppStore.getState().appLoading).toBe(false);
  expect(activeUid).toBe('A');
  expect(clearDatabase).not.toHaveBeenCalled();

  firebase.signInWithEmailAndPassword.mockImplementationOnce(async () => {
    expect(activeUid).toBeNull();
    changeIdentity('A');
    return { data: { isOnBoard: true, uid: 'A' }, error: null };
  });
  await session.appLogin({ email: 'synthetic@example.test', password: 'synthetic' });
  expect(firebase.signOut).toHaveBeenCalledTimes(2);
  expect(useAuthStore.getState().status).toBe('authenticated');
  expect(clearDatabase).not.toHaveBeenCalled();
});

it('ignores duplicate Firebase callbacks while the first restore is still initializing', async () => {
  let finishInitialization: () => void = () => {};
  init.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finishInitialization = resolve;
      }),
  );
  changeIdentity('A');
  await afterQueue();
  expect(useAppStore.getState().appLoading).toBe(true);

  emit({ uid: 'A' });
  finishInitialization();
  await afterQueue();

  expect(profile).toHaveBeenCalledTimes(1);
  expect(init).toHaveBeenCalledTimes(1);
  expect(useAuthStore.getState()).toMatchObject({
    status: 'authenticated',
    userId: 'A',
    localData: { userId: 'A', isReady: true },
  });
  expect(useAppStore.getState().appLoading).toBe(false);
});

it('rejects a credential response for a UID other than the current Firebase identity', async () => {
  changeIdentity(null);
  await afterQueue();
  firebase.signInWithEmailAndPassword.mockImplementationOnce(async () => {
    changeIdentity('A');
    return { data: { isOnBoard: true, uid: 'B' }, error: null };
  });

  const result = await session.appLogin({ email: 'synthetic@example.test', password: 'synthetic' });

  expect(result?.error?.code).toBe('session/not-ready');
  expect(useAuthStore.getState().status).toBe('unauthenticated');
  expect(activeUid).toBeNull();
  expect(occupied).not.toHaveBeenCalled();
  expect(init).not.toHaveBeenCalled();
  expect(clearDatabase).not.toHaveBeenCalled();
});

it('clears the verified owner’s synthetic pending sync queue before Firebase sign-out', async () => {
  ready('A');
  changeIdentity('A');
  await afterQueue();
  const queue = new Set(['pending-fixture']);
  jest.mocked(clearDatabase).mockImplementationOnce(async (identity) => {
    expect(identity).toBe(databaseId);
    queue.clear();
  });
  let pendingAtSignOut: number | undefined;
  let cleanupRecordedAtSignOut: boolean | undefined;
  firebase.signOut.mockImplementationOnce(async () => {
    pendingAtSignOut = queue.size;
    cleanupRecordedAtSignOut = useAuthStore.getState().localData?.dataCleared;
    changeIdentity(null);
    return { data: null, error: null };
  });

  await session.appLogout();

  expect(pendingAtSignOut).toBe(0);
  expect(cleanupRecordedAtSignOut).toBe(true);
  expect(useAuthStore.getState()).toMatchObject({ status: 'unauthenticated', localData: null });
});

it('signs out without clearing local data when its owner does not match the current UID', async () => {
  ready('A');
  changeIdentity('A');
  await afterQueue();

  // Firebase identity can change before its next listener callback arrives.
  activeUid = 'B';
  await session.appLogout();

  expect(firebase.signOut).toHaveBeenCalledTimes(1);
  expect(clearDatabase).not.toHaveBeenCalled();
  expect(useAuthStore.getState()).toMatchObject({
    status: 'unauthenticated',
    localData: { userId: 'A', isReady: true },
  });
});

it('retains the incomplete cleanup marker after a deletion failure and during later login', async () => {
  ready('A');
  changeIdentity('A');
  await afterQueue();
  jest.mocked(clearDatabase).mockRejectedValueOnce(new Error('synthetic partial cleanup'));

  await session.appLogout();

  const pending = { userId: 'A', isReady: false, cleanupPending: true };
  expect(firebase.signOut).not.toHaveBeenCalled();
  expect(useAuthStore.getState()).toMatchObject({
    status: 'unauthenticated',
    localData: pending,
  });
  expect(useAuthStore.getState().localData?.dataCleared).not.toBe(true);
  expect(useAppStore.getState().appLoading).toBe(false);

  firebase.signInWithEmailAndPassword.mockImplementationOnce(async () => {
    changeIdentity('A');
    return { data: { isOnBoard: true, uid: 'A' }, error: null };
  });
  const result = await session.appLogin({ email: 'synthetic@example.test', password: 'synthetic' });

  expect(result?.error?.code).toBe('session/not-ready');
  expect(firebase.signOut).toHaveBeenCalledTimes(2);
  expect(clearDatabase).toHaveBeenCalledTimes(1);
  expect(init).not.toHaveBeenCalled();
  expect(useAuthStore.getState()).toMatchObject({
    status: 'unauthenticated',
    localData: pending,
  });
  expect(toast).toHaveBeenLastCalledWith(
    expect.objectContaining({ text2: expect.stringContaining('Đăng xuất chưa hoàn tất') }),
  );
});

it.each(['settings save', 'profile completion'] as const)(
  'does not prepare local data after onboarding fails at %s',
  async (failedStage) => {
    profile.mockResolvedValueOnce(profileFor(false));
    changeIdentity('A');
    await afterQueue();
    const saveSettings = jest.mocked(updateOnboardingSettings);
    const markComplete = jest.mocked(markUserAsOnboarded);
    saveSettings.mockResolvedValueOnce({ success: failedStage !== 'settings save' });
    markComplete.mockResolvedValueOnce({ success: false });

    await session.completeOnboarding();

    expect(saveSettings).toHaveBeenCalledTimes(1);
    expect(markComplete).toHaveBeenCalledTimes(failedStage === 'settings save' ? 0 : 1);
    expect(init).not.toHaveBeenCalled();
    expect(clearDatabase).not.toHaveBeenCalled();
    expect(useAuthStore.getState()).toMatchObject({
      status: 'unauthenticated',
      onboarding: { userId: 'A', isCompleted: false },
      localData: { userId: 'A', isReady: false },
    });
    expect(useAppStore.getState().appLoading).toBe(false);
    expect(toast).toHaveBeenLastCalledWith(
      expect.objectContaining({ text2: 'Không thể chuẩn bị dữ liệu. Vui lòng thử lại.' }),
    );
  },
);

it('publishes onboarding completion only after the successful local preparation finishes', async () => {
  profile.mockResolvedValueOnce(profileFor(false));
  changeIdentity('A');
  await afterQueue();
  jest.mocked(updateOnboardingSettings).mockResolvedValueOnce({ success: true });
  jest.mocked(markUserAsOnboarded).mockResolvedValueOnce({ success: true });
  let finishInitialization: () => void = () => {};
  init.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finishInitialization = resolve;
      }),
  );

  const completing = session.completeOnboarding();
  await afterQueue();
  expect(useAuthStore.getState()).toMatchObject({
    onboarding: { userId: 'A', isCompleted: false },
    localData: { userId: 'A', isReady: false },
  });
  expect(useAppStore.getState().appLoading).toBe(true);

  finishInitialization();
  await completing;
  expect(useAuthStore.getState()).toMatchObject({
    status: 'authenticated',
    onboarding: { userId: 'A', isCompleted: true },
    localData: { userId: 'A', isReady: true },
  });
  expect(useAppStore.getState().appLoading).toBe(false);
});

it('rebinds legacy readiness only after bootstrap for a new empty database', async () => {
  useAuthStore.getState().setLocalData({ userId: 'A', isReady: true });
  useAuthStore.getState().setOnboarding({ userId: 'A', isCompleted: true });
  init.mockImplementationOnce(async () => {
    expect(useAuthStore.getState()).toMatchObject({
      status: 'initializing',
      localData: { userId: 'A', databaseId, isReady: false },
    });
  });
  changeIdentity('A');
  await afterQueue();
  expect(occupied).toHaveBeenCalledTimes(1);
  expect(init).toHaveBeenCalledTimes(1);
  expect(restoreCategoryMapping).not.toHaveBeenCalled();
  expect(useAuthStore.getState()).toMatchObject({
    status: 'authenticated',
    localData: { userId: 'A', databaseId, isReady: true },
  });
  stop();
  session = new AuthSession();
  stop = session.start();
  changeIdentity('A');
  await afterQueue();
  expect(init).toHaveBeenCalledTimes(1);
  expect(occupied).toHaveBeenCalledTimes(1);
  expect(restoreCategoryMapping).toHaveBeenCalledTimes(1);
});

it('keeps a legacy-ready session gated when the new file cannot bootstrap offline', async () => {
  useAuthStore.getState().setLocalData({ userId: 'A', isReady: true });
  useAuthStore.getState().setOnboarding({ userId: 'A', isCompleted: true });
  init.mockRejectedValueOnce(new Error('offline'));
  changeIdentity('A');
  await afterQueue();
  expect(useAuthStore.getState()).toMatchObject({
    status: 'unauthenticated',
    localData: { userId: 'A', databaseId, isReady: false },
  });
  expect(restoreCategoryMapping).not.toHaveBeenCalled();
  expect(clearDatabase).not.toHaveBeenCalled();
});

it('refuses to adopt an occupied replacement file even when the stored UID is unchanged', async () => {
  ready('A');
  jest.mocked(initializeDatabase).mockResolvedValueOnce('fedcba0987654321fedcba0987654321');
  occupied.mockResolvedValueOnce(true);
  changeIdentity('A');
  await afterQueue();
  expect(useAuthStore.getState()).toMatchObject({
    status: 'unauthenticated',
    localData: { userId: 'A', databaseId, isReady: true },
  });
  expect(init).not.toHaveBeenCalled();
  expect(clearDatabase).not.toHaveBeenCalled();
});

it('does not open a local file whose stored owner differs from Firebase', async () => {
  ready('A');
  changeIdentity('B');
  await afterQueue();
  expect(initializeDatabase).not.toHaveBeenCalled();
  expect(init).not.toHaveBeenCalled();
  expect(useAuthStore.getState().status).toBe('unauthenticated');
});

it('opens the bound database before an explicit cleanup retry after restart', async () => {
  activeUid = 'A';
  useAuthStore.getState().setLocalData({
    userId: 'A',
    databaseId,
    cleanupPending: true,
    isReady: false,
  });
  jest.mocked(clearDatabase).mockImplementationOnce(async (identity) => {
    expect(initializeDatabase).toHaveBeenCalledTimes(1);
    expect(identity).toBe(databaseId);
  });

  await session.appLogout();

  expect(clearDatabase).toHaveBeenCalledTimes(1);
  expect(firebase.signOut).toHaveBeenCalledTimes(1);
  expect(useAuthStore.getState().localData).toBeNull();
});

it('never clears a replacement file during an explicit cleanup retry', async () => {
  activeUid = 'A';
  const pending = { userId: 'A', databaseId, cleanupPending: true, isReady: false };
  useAuthStore.getState().setLocalData(pending);
  jest.mocked(initializeDatabase).mockResolvedValueOnce('fedcba0987654321fedcba0987654321');

  await session.appLogout();

  expect(clearDatabase).not.toHaveBeenCalled();
  expect(firebase.signOut).not.toHaveBeenCalled();
  expect(useAuthStore.getState().localData).toMatchObject(pending);
});

it.each(['read failure', 'invalid JSON', 'unsupported version', 'bad database generation'])(
  'blocks startup and every auth action without changing protected bytes on %s',
  async (failure) => {
    stop();
    const valid = {
      state: { onboarding: null, localData: { userId: 'A', databaseId, isReady: true } },
      version: 1,
    };
    const bytes =
      failure === 'invalid JSON'
        ? '{invalid'
        : failure === 'unsupported version'
        ? JSON.stringify({ ...valid, version: 2 })
        : failure === 'bad database generation'
        ? JSON.stringify({
            ...valid,
            state: { ...valid.state, localData: { ...valid.state.localData, databaseId: 'bad' } },
          })
        : JSON.stringify(valid);
    storage.values.set(MMKV_KEY.AUTH, bytes);
    storage.failRead = failure === 'read failure';
    await useAuthStore.persist.rehydrate();
    expect(isAuthStorageReady()).toBe(false);

    authClient.onAuthStateChanged.mockClear();
    authClient.getCurrentUser.mockClear();
    session = new AuthSession();
    stop = session.start();
    // Simulate an already queued callback from the listener that was disposed.
    changeIdentity('A');
    await afterQueue();
    await session.appLogin({ email: 'synthetic@example.test', password: 'synthetic' });
    await session.appSignup({
      displayName: 'Fixture',
      email: 'synthetic@example.test',
      password: 'synthetic',
    });
    await session.completeOnboarding();
    await session.appLogout();

    expect(authClient.onAuthStateChanged).not.toHaveBeenCalled();
    expect(authClient.getCurrentUser).not.toHaveBeenCalled();
    expect(firebase.signInWithEmailAndPassword).not.toHaveBeenCalled();
    expect(firebase.signUpWithEmailAndPassword).not.toHaveBeenCalled();
    expect(updateOnboardingSettings).not.toHaveBeenCalled();
    expect(markUserAsOnboarded).not.toHaveBeenCalled();
    expect(firebase.signOut).not.toHaveBeenCalled();
    expect(initializeDatabase).not.toHaveBeenCalled();
    expect(clearDatabase).not.toHaveBeenCalled();
    expect(storage.values.get(MMKV_KEY.AUTH)).toBe(bytes);
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({
        text2: 'Không thể xác minh dữ liệu trên thiết bị thuộc tài khoản này.',
      }),
    );
  },
);

it('does not bootstrap or sign out when the new database owner marker cannot be saved', async () => {
  useAuthStore.getState().setLocalData(null);
  useSettingsStore.setState({ ownerId: 'A' });
  const original = storage.values.get(MMKV_KEY.AUTH);
  storage.rejectWrite = (value) => JSON.parse(value).state.localData?.databaseId === databaseId;
  changeIdentity('A');
  await afterQueue();

  expect(isAuthStorageReady()).toBe(false);
  expect(occupied).toHaveBeenCalledTimes(1);
  expect(init).not.toHaveBeenCalled();
  expect(firebase.signOut).not.toHaveBeenCalled();
  expect(clearDatabase).not.toHaveBeenCalled();
  expect(storage.values.get(MMKV_KEY.AUTH)).toBe(original);
  expect(useAuthStore.getState()).toMatchObject({ status: 'unauthenticated', localData: null });
});

it('never publishes ready or authenticated after its ownership write fails', async () => {
  const bound = { userId: 'A', databaseId, isReady: false };
  useAuthStore.getState().setLocalData(bound);
  useSettingsStore.setState({ ownerId: 'A' });
  const original = storage.values.get(MMKV_KEY.AUTH);
  const observe = jest.fn();
  const unsubscribe = useAuthStore.subscribe(observe);
  try {
    storage.rejectWrite = (value) => JSON.parse(value).state.localData?.isReady === true;
    changeIdentity('A');
    await afterQueue();
  } finally {
    unsubscribe();
  }

  expect(init).toHaveBeenCalledTimes(1);
  expect(isAuthStorageReady()).toBe(false);
  expect(observe).not.toHaveBeenCalledWith(
    expect.objectContaining({ status: 'authenticated' }),
    expect.anything(),
  );
  expect(observe).not.toHaveBeenCalledWith(
    expect.objectContaining({ localData: expect.objectContaining({ isReady: true }) }),
    expect.anything(),
  );
  expect(useAuthStore.getState()).toMatchObject({ status: 'unauthenticated', localData: bound });
  expect(firebase.signOut).not.toHaveBeenCalled();
  expect(storage.values.get(MMKV_KEY.AUTH)).toBe(original);
});

it('never clears the database or signs out when writing the pending cleanup marker fails', async () => {
  ready('A');
  changeIdentity('A');
  await afterQueue();
  expect(useAuthStore.getState().status).toBe('authenticated');
  const original = storage.values.get(MMKV_KEY.AUTH);
  jest.mocked(initializeDatabase).mockClear();

  storage.rejectWrite = (value) => JSON.parse(value).state.localData?.cleanupPending === true;
  await session.appLogout();

  expect(isAuthStorageReady()).toBe(false);
  expect(initializeDatabase).not.toHaveBeenCalled();
  expect(clearDatabase).not.toHaveBeenCalled();
  expect(firebase.signOut).not.toHaveBeenCalled();
  expect(useSettingsStore.getState().ownerId).toBe('A');
  expect(useAuthStore.getState()).toMatchObject({
    status: 'unauthenticated',
    localData: { userId: 'A', databaseId, isReady: true },
  });
  expect(storage.values.get(MMKV_KEY.AUTH)).toBe(original);
});

it('invalidates an in-progress restore when persistence fails before database initialization', async () => {
  let releaseProfile: ((value: ReturnType<typeof profileFor>) => void) | undefined;
  profile.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        releaseProfile = resolve;
      }),
  );
  changeIdentity('A');
  await afterQueue();
  expect(profile).toHaveBeenCalledTimes(1);
  expect(initializeDatabase).not.toHaveBeenCalled();

  storage.values.set(MMKV_KEY.AUTH, '{queued callback fixture');
  await useAuthStore.persist.rehydrate();
  expect(isAuthStorageReady()).toBe(false);
  releaseProfile?.(profileFor(true));
  await afterQueue();

  expect(useAuthStore.getState().status).toBe('unauthenticated');
  expect(useAppStore.getState().appLoading).toBe(false);
  expect(initializeDatabase).not.toHaveBeenCalled();
  expect(init).not.toHaveBeenCalled();
  expect(firebase.signOut).not.toHaveBeenCalled();
  expect(storage.values.get(MMKV_KEY.AUTH)).toBe('{queued callback fixture');
});

it('forces a fresh ownership check when manual hydration replaces a healthy auth snapshot', async () => {
  ready('A');
  changeIdentity('A');
  await afterQueue();
  expect(useAuthStore.getState().status).toBe('authenticated');
  jest.mocked(initializeDatabase).mockClear();
  toast.mockClear();
  authClient.onAuthStateChanged.mockClear();

  const replacement = JSON.stringify({
    state: { onboarding: null, localData: { userId: 'B', databaseId, isReady: true } },
    version: 1,
  });
  storage.values.set(MMKV_KEY.AUTH, replacement);
  await useAuthStore.persist.rehydrate();

  expect(isAuthStorageReady()).toBe(true);
  expect(useAuthStore.getState().status).toBe('initializing');
  expect(toast).not.toHaveBeenCalled(); // A successful hydration did not emit a failure.
  expect(authClient.onAuthStateChanged).toHaveBeenCalledTimes(1);
  changeIdentity('A');
  await afterQueue();
  expect(initializeDatabase).not.toHaveBeenCalled();
  expect(clearDatabase).not.toHaveBeenCalled();
  expect(storage.values.get(MMKV_KEY.AUTH)).toBe(replacement);
  expect(useAuthStore.getState()).toMatchObject({
    status: 'unauthenticated',
    localData: { userId: 'B', databaseId, isReady: true },
  });
});

it('restores a verified owner without rewriting unreadable noncritical settings', async () => {
  ready('A');
  useSettingsStore.setState({ ownerId: 'previous' });
  const unreadable = '{synthetic-preferences';
  storage.values.set(MMKV_KEY.SETTINGS, unreadable);
  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  try {
    await useSettingsStore.persist.rehydrate();
    expect(useSettingsStore.persist.hasHydrated()).toBe(false);
    changeIdentity('A');
    await afterQueue();

    expect(useAuthStore.getState()).toMatchObject({
      status: 'authenticated',
      localData: { userId: 'A', databaseId, isReady: true },
    });
    expect(useSettingsStore.getState().ownerId).toBe('A');
    expect(storage.values.get(MMKV_KEY.SETTINGS)).toBe(unreadable);
    expect(clearDatabase).not.toHaveBeenCalled();
    expect(firebase.signOut).not.toHaveBeenCalled();
  } finally {
    storage.values.set(
      MMKV_KEY.SETTINGS,
      JSON.stringify({ version: 1, state: { ownerId: 'A', settings: {} } }),
    );
    await useSettingsStore.persist.rehydrate();
    info.mockRestore();
  }
});
