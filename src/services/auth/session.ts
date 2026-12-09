import { PROFILE_READ_TIMEOUT_MS, readSessionData } from 'services/firebase/read-session-data';
import { getProfileRecoveryReason, resolveProfileOnboarding } from 'services/firebase/profile-onboarding';
import type { FirebaseAuthTypes } from '@react-native-firebase/auth';
import { clearAllData } from 'database/index';
import { useAuthStore } from 'features/Auth/store/auth.store';
import { useSettingsStore } from 'features/Settings/store/settings.store';
import { updateOnboardingSettings } from 'services/api/app';
import { markUserAsOnboarded } from 'services/api/user';
import { fireBaseAuthService as firebase } from 'services/firebase/services/auth';
import { userService } from 'services/firebase/services/user';
import { FirebaseError } from 'services/firebase/types';
import initializeAppData, {
  hasLocalData,
  restoreCategoryMapping,
} from 'services/initialization/helper';
import { useAppStore } from 'store/app.store';
import { InitializationStageError, withInitializationStage } from 'services/initialization/stage';
import { resetUserState } from 'store/reset-user-state';
import { showToast } from 'utils/system';
import type { TLogin, TRegister } from 'utils/types/auth';

const recoveryMessage = 'Không thể chuẩn bị dữ liệu. Vui lòng thử lại hoặc đăng xuất.';
const ownershipMessage = 'Không thể xác minh dữ liệu trên thiết bị thuộc tài khoản này.';
const currentUid = () => firebase.getCurrentUser()?.uid ?? null;
const authState = useAuthStore.getState;
const setLoading = (loading: boolean) => useAppStore.getState().setAppLoading(loading);

let lifecycleTail: Promise<unknown> = Promise.resolve();

function inOrder<T>(work: () => Promise<T>): Promise<T> {
  const result = lifecycleTail.then(work);
  lifecycleTail = result.catch(() => undefined);
  return result;
}

export class AuthSession {
  private generation = 0;
  private active = false;
  private interactive = false;
  private observedUid: string | null | undefined;

  constructor(private readonly setError: (message: string | null) => void) {}

  start = () => {
    this.active = true;
    this.observedUid = undefined;
    authState().transition('initializing');
    const unsubscribe = firebase.onAuthStateChanged(this.onAuthStateChanged);
    return () => {
      this.active = false;
      this.generation++;
      this.interactive = false;
      unsubscribe();
    };
  };

  private valid(generation: number) {
    return this.active && generation === this.generation;
  }

  private guard(generation: number, uid: string | null) {
    return () => {
      if (!this.valid(generation) || currentUid() !== uid) throw new Error('Session changed');
    };
  }

  private onAuthStateChanged = (user: FirebaseAuthTypes.User | null) => {
    const uid = user?.uid ?? null;
    if (!this.active || currentUid() !== uid || this.interactive || uid === this.observedUid)
      return;
    this.observedUid = uid;
    void this.restore(uid);
  };

  private begin(status: 'authenticating' | 'initializing', uid: string | null = null) {
    const generation = ++this.generation;
    authState().transition(status, uid);
    this.setError(null);
    setLoading(true);
    return generation;
  }

  private finish(generation: number) {
    if (this.valid(generation)) {
      this.interactive = false;
      setLoading(false);
    }
  }

  private async prepare(uid: string, assertActive: () => void, cloudOnboarded?: boolean) {
    assertActive();
    const { localData, onboarding } = authState();
    if (localData && localData.userId !== uid) throw new Error(ownershipMessage);
    if (localData?.cleanupPending)
      throw new Error('Đăng xuất chưa hoàn tất. Vui lòng đăng xuất lại.');
    if (useSettingsStore.getState().ownerId !== uid) {
      resetUserState(localData);
      authState().transition('initializing', uid);
      useSettingsStore.setState({ ownerId: uid });
    }

    let isCompleted =
      cloudOnboarded ??
      (onboarding?.userId === uid && localData?.isReady ? onboarding.isCompleted : undefined);
    if (isCompleted === undefined) {
      isCompleted = await withInitializationStage('Hồ sơ tài khoản', async () => {
        const profile = await readSessionData(userService.getUserProfile(), PROFILE_READ_TIMEOUT_MS);
        assertActive();
        return resolveProfileOnboarding(profile);
      });
    }

    if (!localData) {
      const occupied = await withInitializationStage('Kiểm tra dữ liệu trên thiết bị', hasLocalData);
      assertActive();
      if (occupied) throw new Error(ownershipMessage);
      authState().setLocalData({ userId: uid, isReady: false });
    }

    if (isCompleted) {
      if (localData?.isReady) {
        await withInitializationStage('Danh mục vay và cho vay', () =>
          restoreCategoryMapping(assertActive),
        );
      } else {
        await withInitializationStage('Khởi tạo dữ liệu', () => initializeAppData(assertActive));
      }
      assertActive();
      authState().setLocalData({ userId: uid, isReady: true });
    }

    authState().setOnboarding({ userId: uid, isCompleted });
    authState().transition('authenticated', uid);
    return isCompleted;
  }

  private restore(uid: string | null) {
    const previousUid = authState().userId;
    const generation = this.begin('initializing', uid);
    const assertActive = this.guard(generation, uid);
    return inOrder(async () => {
      assertActive();
      if (previousUid && previousUid !== uid) {
        const preserved = authState().localData;
        resetUserState(preserved);
        authState().transition('initializing', uid);
      }
      if (uid) {
        await this.prepare(uid, assertActive);
      } else {
        const preserved = authState().localData;
        resetUserState(preserved);
        authState().transition('unauthenticated');
        if (!preserved) useAuthStore.persist.clearStorage();
      }
    })
      .catch((error: unknown) => {
        if (this.valid(generation) && currentUid() === uid) this.showRecovery(error);
      })
      .finally(() => this.finish(generation));
  }

  retry = () => {
    if (!this.interactive && this.active) void this.restore(currentUid());
  };

  private showRecovery(error: unknown) {
    const controlledMessages = [
      ownershipMessage,
      'Đăng xuất chưa hoàn tất. Vui lòng đăng xuất lại.',
    ];
    const message =
      error instanceof Error && controlledMessages.includes(error.message)
        ? error.message
        : error instanceof InitializationStageError
          ? `Không thể chuẩn bị dữ liệu: ${error.stage}. ${error.stage === 'Hồ sơ tài khoản' ? getProfileRecoveryReason(error.original) + ' ' : ''}Vui lòng thử lại hoặc đăng xuất.`
          : recoveryMessage;
    if (__DEV__) {
      const original = error instanceof InitializationStageError ? error.original : error;
      console.warn('[AuthSession] Recovery', {
        stage: error instanceof InitializationStageError ? error.stage : 'Session',
        errorType: original instanceof Error ? original.name : typeof original,
        errorCode: original instanceof FirebaseError && /^[a-z0-9/_-]{1,80}$/i.test(original.code)
          ? original.code
          : undefined,
      });
    }
    this.setError(message);
  }

  private async authenticate<T>(
    request: () => Promise<{ data: T | null; error: FirebaseError | null }>,
    onboarding: (data: T) => boolean,
    responseUid: (data: T) => string,
  ) {
    if (!this.active || this.interactive) {
      return { data: null, error: new FirebaseError('session/busy', recoveryMessage) };
    }
    this.interactive = true;
    const generation = this.begin('authenticating');
    return inOrder(async () => {
      this.guard(generation, null)();
      const result = await request();
      if (!this.valid(generation)) throw new Error('Session changed');
      const uid = currentUid();
      this.observedUid = uid;
      if (result.error) {
        showToast({ type: 'error', text2: result.error.message });
        if (uid) this.showRecovery(new InitializationStageError('Hồ sơ tài khoản', result.error));
        else authState().transition('unauthenticated');
        return result;
      }
      if (!uid || !result.data) throw new Error(recoveryMessage);
      if (responseUid(result.data) !== uid) {
        throw new Error('Session changed');
      }
      authState().transition('initializing', uid);
      await this.prepare(uid, this.guard(generation, uid), onboarding(result.data));
      return result;
    })
      .catch((error: unknown) => {
        if (this.valid(generation)) this.showRecovery(error);
        return { data: null, error: new FirebaseError('session/not-ready', recoveryMessage) };
      })
      .finally(() => {
        this.finish(generation);
        this.reconcileIdentity();
      });
  }

  appLogin = (input: TLogin) =>
    this.authenticate(
      () => firebase.signInWithEmailAndPassword(input),
      (data) => data.isOnBoard,
      (data) => data.uid,
    );

  appSignup = (input: TRegister) =>
    this.authenticate(
      () => firebase.signUpWithEmailAndPassword(input),
      () => false,
      (data) => data.user.uid,
    );

  completeOnboarding = async () => {
    const { userId, status, onboarding, localData } = authState();
    if (
      !userId ||
      status !== 'authenticated' ||
      onboarding?.isCompleted ||
      localData?.userId !== userId ||
      this.interactive
    )
      return;
    this.interactive = true;
    const generation = ++this.generation;
    const assertActive = this.guard(generation, userId);
    setLoading(true);

    try {
      await inOrder(async () => {
        assertActive();
        const { appearance, report, notification } = useSettingsStore.getState().settings;
        if (!(await updateOnboardingSettings({ appearance, report, notification })).success) {
          throw new Error(recoveryMessage);
        }
        assertActive();
        if (!(await markUserAsOnboarded()).success) throw new Error(recoveryMessage);
        assertActive();
        await this.prepare(userId, assertActive, true);
      });
    } catch (error) {
      if (this.valid(generation) && currentUid() === userId) {
        authState().transition('initializing', userId);
        this.showRecovery(error);
      }
    } finally {
      this.finish(generation);
      this.reconcileIdentity();
    }
  };

  private reconcileIdentity() {
    if (!this.active || this.interactive) return;
    const uid = currentUid();
    if (uid !== this.observedUid) {
      this.observedUid = uid;
      void this.restore(uid);
    }
  }

  appLogout = async () => {
    if (!this.active || this.interactive) return;
    this.interactive = true;
    const uid = currentUid();
    const generation = this.begin('initializing', uid);
    const assertActive = this.guard(generation, uid);
    try {
      await inOrder(async () => {
        assertActive();
        const owner = authState().localData;
        if (uid && owner?.userId === uid) {
          const pending = {
            userId: uid,
            isReady: false,
            cleanupPending: true,
            dataCleared: owner.dataCleared,
          };
          resetUserState(pending);
          if (!pending.dataCleared) {
            await clearAllData();
            assertActive();
            authState().setLocalData({ ...pending, dataCleared: true });
          }
        } else {
          // The explicit logout must never delete data whose owner cannot be verified.
          resetUserState(owner);
        }
        const { error } = await firebase.signOut();
        if (error) throw error;
        if (!this.valid(generation) || currentUid()) throw new Error('Session changed');
        if (owner?.userId === uid) authState().setLocalData(null);
        this.observedUid = null;
        authState().transition('unauthenticated');
        if (!authState().localData) useAuthStore.persist.clearStorage();
      });
    } catch (error) {
      if (this.valid(generation)) {
        this.setError('Đăng xuất chưa hoàn tất. Vui lòng đăng xuất lại.');
      }
    } finally {
      this.finish(generation);
      this.reconcileIdentity();
    }
  };
}
