import { AuthSession } from './session';
import { fireBaseAuthService } from 'services/firebase/services/auth';
import { userService } from 'services/firebase/services/user';
import { appSettingsFb } from 'modules/settings/repositories/remote/settings.repository';
import { updateCategoriesConfig } from 'modules/settings/services/settings.service';
import { useAuthStore } from 'features/Auth/store/auth.store';
import { useSettingsStore } from 'modules/settings/store';
import { useAppStore } from 'store/app.store';
import { resetUserState } from 'store/reset-user-state';
import initializeAppData, {
  hasLocalData,
  restoreCategoryMapping,
} from 'services/initialization/helper';
import { clearAllData } from 'core/database/index';
import { FirebaseError } from 'core/firebase/types';
import { showToast } from 'ui/utils/toast';

jest.mock('react-native-mmkv', () => ({
  createMMKV: () => {
    const values = new Map();
    return {
      getString: (key: string) => values.get(key),
      set: (key: string, value: string) => values.set(key, value),
      remove: (key: string) => values.delete(key),
    };
  },
}));
jest.mock('services/firebase/services/auth', () => ({
  fireBaseAuthService: {
    getCurrentUser: jest.fn(),
    onAuthStateChanged: jest.fn(),
    signInWithEmailAndPassword: jest.fn(),
    signUpWithEmailAndPassword: jest.fn(),
    signOut: jest.fn(),
  },
}));
jest.mock('services/firebase/services/user', () => ({
  userService: { getUserProfile: jest.fn() },
}));
jest.mock('modules/settings/repositories/remote/settings.repository', () => ({
  appSettingsFb: { updateSettings: jest.fn() },
}));
jest.mock('core/firebase/config', () => ({
  FB_PATH: { SETTINGS_CHILD: { CATEGORIES: 'categories' } },
}));
jest.mock('modules/settings/services/onboarding-settings.service', () => ({
  updateOnboardingSettings: jest.fn(async () => ({ success: true })),
}));
jest.mock('services/api/user', () => ({
  markUserAsOnboarded: jest.fn(async () => ({ success: true })),
}));
jest.mock('core/database/index', () => ({ clearAllData: jest.fn() }));
jest.mock('ui/utils/toast', () => ({ showToast: jest.fn() }));
jest.mock('services/initialization/helper', () => ({
  __esModule: true,
  default: jest.fn(),
  hasLocalData: jest.fn(),
  restoreCategoryMapping: jest.fn(),
}));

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
const user = (uid: string) => ({ uid } as NonNullable<ReturnType<typeof firebase.getCurrentUser>>);

function changeIdentity(uid: string | null) {
  activeUid = uid;
  emit(uid ? { uid } : null);
}
function ready(uid: string) {
  useAuthStore.getState().setLocalData({ userId: uid, isReady: true });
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
  firebase.getCurrentUser.mockImplementation(() => (activeUid ? user(activeUid) : null));
  firebase.onAuthStateChanged.mockImplementation((listener) => {
    emit = (value) => listener(value ? user(value.uid) : null);
    return jest.fn();
  });
  occupied.mockResolvedValue(false);
  profile.mockResolvedValue(profileFor(true));
  init.mockResolvedValue(undefined);
  jest.mocked(restoreCategoryMapping).mockResolvedValue(undefined);
  jest.mocked(clearAllData).mockResolvedValue(undefined);
  firebase.signOut.mockImplementation(async () => {
    changeIdentity(null);
    return { data: null, error: null };
  });
  session = new AuthSession();
  stop = session.start();
});
afterEach(() => stop());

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
  expect(clearAllData).not.toHaveBeenCalled();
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
  expect(clearAllData).not.toHaveBeenCalled();
  expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ text2: expect.stringContaining('xác minh') }));
});

it('refuses a populated unowned database without initializing or clearing it', async () => {
  occupied.mockResolvedValue(true);
  changeIdentity('A');
  await afterQueue();
  expect(useAuthStore.getState().status).toBe('unauthenticated');
  expect(init).not.toHaveBeenCalled();
  expect(clearAllData).not.toHaveBeenCalled();
});

it('keeps navigation gated if explicit sign-out fails after database cleanup', async () => {
  ready('A');
  changeIdentity('A');
  await afterQueue();
  firebase.signOut.mockResolvedValue({ data: null, error: new FirebaseError('test', 'failed') });
  await session.appLogout();
  expect(clearAllData).toHaveBeenCalledTimes(1);
  expect(useAuthStore.getState()).toMatchObject({
    status: 'unauthenticated',
    localData: { userId: 'A', cleanupPending: true, dataCleared: true },
  });
  expect(useAppStore.getState().appLoading).toBe(false);
  expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ text2: expect.stringContaining('Đăng xuất') }));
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
  expect(clearAllData).toHaveBeenCalledTimes(1);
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
    expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ text2: expect.stringContaining('Firebase không phản hồi') }));
  } finally {
    jest.useRealTimers();
  }
});

it('holds Main until onboarding settings, cloud completion and local initialization succeed', async () => {
  const { updateOnboardingSettings } = jest.requireMock('modules/settings/services/onboarding-settings.service');
  const { markUserAsOnboarded } = jest.requireMock('services/api/user');
  const steps: string[] = [];
  updateOnboardingSettings.mockImplementation(async () => {
    steps.push('settings');
    return { success: true };
  });
  markUserAsOnboarded.mockImplementation(async () => {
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
  expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ text2: expect.stringContaining('Kiểm tra dữ liệu trên thiết bị') }));
  expect(toast.mock.lastCall?.[0].text2).not.toContain('private diagnostic details');
  expect(init).not.toHaveBeenCalled();
  expect(clearAllData).not.toHaveBeenCalled();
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
  expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ text2: expect.stringContaining('Không tìm thấy hồ sơ') }));
  expect(init).not.toHaveBeenCalled();
  expect(useAuthStore.getState().localData).toBeNull();
});

it('reports permission errors on the explicit login path', async () => {
  changeIdentity(null);
  await afterQueue();
  firebase.signInWithEmailAndPassword.mockImplementationOnce(async () => {
    changeIdentity('A');
    return { data: null, error: new FirebaseError('database/permission-denied', 'private details') };
  });
  await session.appLogin({ email: 'synthetic@example.test', password: 'synthetic' });
  expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ text2: expect.stringContaining('Firebase từ chối quyền đọc hồ sơ') }));
  expect(init).not.toHaveBeenCalled();
});


it('returns to login even if failed initialization cannot sign out, and retries sign-out before credentials', async () => {
  init.mockRejectedValueOnce(new Error('offline'));
  firebase.signOut.mockResolvedValueOnce({ data: null, error: new FirebaseError('test', 'failed') });
  changeIdentity('A');
  await afterQueue();
  expect(useAuthStore.getState().status).toBe('unauthenticated');
  expect(useAppStore.getState().appLoading).toBe(false);
  expect(activeUid).toBe('A');
  expect(clearAllData).not.toHaveBeenCalled();

  firebase.signInWithEmailAndPassword.mockImplementationOnce(async () => {
    expect(activeUid).toBeNull();
    changeIdentity('A');
    return { data: { isOnBoard: true, uid: 'A' }, error: null };
  });
  await session.appLogin({ email: 'synthetic@example.test', password: 'synthetic' });
  expect(firebase.signOut).toHaveBeenCalledTimes(2);
  expect(useAuthStore.getState().status).toBe('authenticated');
  expect(clearAllData).not.toHaveBeenCalled();
});
