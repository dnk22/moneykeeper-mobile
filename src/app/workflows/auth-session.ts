import { getCurrentUser, onAuthStateChanged } from 'core/firebase/auth/auth.client';
import { PROFILE_READ_TIMEOUT_MS, readSessionData } from 'core/firebase/shared/firebase.timeout';
import {
  getProfileRecoveryReason,
  resolveProfileOnboarding,
} from 'modules/auth/utils/profile-onboarding';
import type { User } from 'core/firebase/auth/auth.types';
import { initializeDatabase } from 'core/database/client/database.client';
import { clearDatabase } from 'core/database/operations/database.cleanup';
import {
  assertAuthStorageReady,
  isAuthStorageHydrating,
  isAuthStorageReady,
  subscribeAuthStorage,
  useAuthStore,
} from 'modules/auth/store';
import { setSettingsOwnerForSession, useSettingsStore } from 'modules/settings/store';
import { updateOnboardingSettings } from 'modules/settings/services/onboarding-settings.service';
import { markUserAsOnboarded } from 'modules/auth/services/user-profile.service';
import { fireBaseAuthService as firebase } from 'modules/auth/services/auth.service';
import { userService } from 'modules/auth/repositories/remote/user-profile.repository';
import { FirebaseError } from 'core/firebase';
import { logger, type AuthSessionLogStage } from 'core/logger';
import initializeAppData, {
  hasLocalData,
  restoreCategoryMapping,
} from 'app/bootstrap/initialize-app-data';
import { useAppStore } from 'app/store/app.store';
import {
  InitializationStageError,
  withInitializationStage,
} from 'app/bootstrap/initialization-stage';
import { resetUserState } from 'app/store/reset-user-state';
import { showToast } from 'ui/utils/toast';
import type { TLogin, TRegister } from 'modules/auth/types/auth.types';

const recoveryMessage = 'Không thể chuẩn bị dữ liệu. Vui lòng thử lại.';
const cleanupMessage = 'Đăng xuất chưa hoàn tất. Vui lòng thử lại.';
const ownershipMessage = 'Không thể xác minh dữ liệu trên thiết bị thuộc tài khoản này.';
const currentUid = () => getCurrentUser()?.uid ?? null;
const authState = useAuthStore.getState;
const setLoading = (loading: boolean) => useAppStore.getState().setAppLoading(loading);

function getSessionLogStage(stage: string | undefined): AuthSessionLogStage {
  switch (stage) {
    case 'Hồ sơ tài khoản':
      return 'profile';
    case 'Kiểm tra dữ liệu trên thiết bị':
      return 'database';
    case 'Danh mục vay và cho vay':
      return 'categoryMapping';
    case 'Khởi tạo dữ liệu':
      return 'initializeData';
    case 'Thiết lập ứng dụng':
      return 'appSettings';
    case 'Ngân hàng':
      return 'banks';
    case 'Danh mục giao dịch':
      return 'transactionCategories';
    case 'Tài khoản, giao dịch và số dư':
      return 'financialData';
    default:
      return 'session';
  }
}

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
  private storageBlock: 'hydrating' | 'failed' | null = null;
  private observedUid: string | null | undefined;

  start = () => {
    this.active = true;
    this.storageBlock = null;
    let unsubscribeAuth: (() => void) | undefined;
    const updateSubscription = () => {
      if (!this.active) return;
      if (!this.checkStorage()) {
        unsubscribeAuth?.();
        unsubscribeAuth = undefined;
      } else if (!unsubscribeAuth) {
        this.observedUid = undefined;
        authState().transition('initializing');
        unsubscribeAuth = onAuthStateChanged(this.onAuthStateChanged);
      }
    };
    const unsubscribeStorage = subscribeAuthStorage(updateSubscription);
    updateSubscription();
    return () => {
      this.active = false;
      this.generation++;
      this.interactive = false;
      unsubscribeStorage();
      unsubscribeAuth?.();
    };
  };

  private checkStorage(reportAgain = false) {
    if (isAuthStorageReady()) {
      this.storageBlock = null;
      return true;
    }
    if (!this.active) return false;
    const previousBlock = this.storageBlock;
    this.storageBlock = isAuthStorageHydrating() ? 'hydrating' : 'failed';
    if (previousBlock === null) {
      // Invalidate in-flight work without reading Firebase or persisting a reset.
      this.generation++;
      this.interactive = false;
      authState().transition('unauthenticated');
      setLoading(false);
    }
    if (this.storageBlock === 'failed' && (previousBlock !== 'failed' || reportAgain)) {
      showToast({ type: 'error', text2: ownershipMessage, visibilityTime: 5000 });
    }
    return false;
  }

  private valid(generation: number) {
    return this.active && generation === this.generation;
  }

  private guard(generation: number, uid: string | null) {
    return () => {
      assertAuthStorageReady();
      if (!this.valid(generation) || currentUid() !== uid) throw new Error('Session changed');
    };
  }

  private onAuthStateChanged = (user: User | null) => {
    const uid = user?.uid ?? null;
    if (
      !this.active ||
      !this.checkStorage() ||
      currentUid() !== uid ||
      this.interactive ||
      uid === this.observedUid
    )
      return;
    this.observedUid = uid;
    void this.restore(uid);
  };

  private begin(status: 'authenticating' | 'initializing', uid: string | null = null) {
    const generation = ++this.generation;
    authState().transition(status, uid);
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
    if (localData?.cleanupPending) throw new Error(cleanupMessage);
    if (useSettingsStore.getState().ownerId !== uid) {
      resetUserState(localData);
      authState().transition('initializing', uid);
      setSettingsOwnerForSession(uid);
    }

    let isCompleted =
      cloudOnboarded ??
      (onboarding?.userId === uid && localData?.isReady ? onboarding.isCompleted : undefined);
    if (isCompleted === undefined) {
      isCompleted = await withInitializationStage('Hồ sơ tài khoản', async () => {
        const profile = await readSessionData(
          userService.getUserProfile(),
          PROFILE_READ_TIMEOUT_MS,
        );
        assertActive();
        return resolveProfileOnboarding(profile);
      });
    }

    assertActive();
    const databaseId = await withInitializationStage(
      'Kiểm tra dữ liệu trên thiết bị',
      initializeDatabase,
    );
    assertActive();
    const matchesDatabase = localData?.databaseId === databaseId;
    if (!matchesDatabase) {
      const occupied = await withInitializationStage(
        'Kiểm tra dữ liệu trên thiết bị',
        hasLocalData,
      );
      assertActive();
      if (occupied) throw new Error(ownershipMessage);
      authState().setLocalData({ userId: uid, databaseId, isReady: false });
    }

    if (isCompleted) {
      if (matchesDatabase && localData?.isReady) {
        await withInitializationStage('Danh mục vay và cho vay', () =>
          restoreCategoryMapping(assertActive),
        );
      } else {
        await withInitializationStage('Khởi tạo dữ liệu', () => initializeAppData(assertActive));
      }
      assertActive();
      authState().setLocalData({ userId: uid, databaseId, isReady: true });
    }

    authState().setOnboarding({ userId: uid, isCompleted });
    assertActive();
    authState().transition('authenticated', uid);
    return isCompleted;
  }

  private restore(uid: string | null) {
    const previousUid = authState().userId;
    const generation = this.begin('initializing', uid);
    const assertActive = this.guard(generation, uid);
    return inOrder(async () => {
      try {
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
      } catch (error) {
        if (this.valid(generation) && this.checkStorage() && currentUid() === uid) {
          await this.endFailedSession(generation, error);
        }
      } finally {
        this.finish(generation);
      }
    });
  }

  private errorMessage(error: unknown) {
    const controlledMessages = [ownershipMessage, cleanupMessage];
    const message =
      error instanceof Error && controlledMessages.includes(error.message)
        ? error.message
        : error instanceof InitializationStageError
        ? `Không thể chuẩn bị dữ liệu: ${error.stage}. ${
            error.stage === 'Hồ sơ tài khoản' ? getProfileRecoveryReason(error.original) + ' ' : ''
          }Vui lòng thử lại.`
        : recoveryMessage;
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      const stageError = error instanceof InitializationStageError ? error : undefined;
      logger.warn('auth.session.failed', stageError ? stageError.original : error, {
        stage: getSessionLogStage(stageError?.stage),
      });
    }
    return message;
  }

  /**
   * End a failed authentication attempt without running destructive logout cleanup.
   * A failed sign-out is retried before the next credential request.
   */
  private async endFailedSession(generation: number, error: unknown) {
    if (!this.valid(generation) || !this.checkStorage()) return;
    this.interactive = true;
    const message = this.errorMessage(error);
    let signOutFailed = false;
    try {
      await this.signOutIdentity(generation);
    } catch {
      signOutFailed = true;
    }
    if (!this.valid(generation) || !this.checkStorage()) return;
    this.observedUid = currentUid();
    authState().transition('unauthenticated');
    setLoading(false);
    showToast({
      type: 'error',
      text2: signOutFailed
        ? `${message} Không thể kết thúc phiên Firebase; hãy đăng nhập lại.`
        : message,
      visibilityTime: 5000,
    });
  }

  // This helper never deletes local database rows or resets feature stores.
  private async signOutIdentity(generation: number) {
    assertAuthStorageReady();
    if (!this.valid(generation)) throw new Error('Session changed');
    const uid = currentUid();
    if (uid) {
      const { error } = await firebase.signOut();
      assertAuthStorageReady();
      if (error) throw error;
      if (!this.valid(generation) || currentUid()) throw new Error('Session changed');
    }

    // An earlier explicit logout may already have finished its database cleanup.
    // Release only a verified completed marker, never a partially cleaned database.
    const owner = authState().localData;
    if (owner?.cleanupPending && owner.dataCleared && (!uid || owner.userId === uid)) {
      authState().setLocalData(null);
    }
    this.observedUid = null;
  }

  private async authenticate<T>(
    request: () => Promise<{ data: T | null; error: FirebaseError | null }>,
    onboarding: (data: T) => boolean,
    responseUid: (data: T) => string,
  ) {
    if (this.active && !this.checkStorage(true)) {
      return { data: null, error: new FirebaseError('session/not-ready', ownershipMessage) };
    }
    if (!this.active || this.interactive || authState().status !== 'unauthenticated') {
      return { data: null, error: new FirebaseError('session/busy', recoveryMessage) };
    }
    this.interactive = true;
    const generation = this.begin('authenticating');
    return inOrder(async () => {
      try {
        // A previous failed sign-out can leave Firebase authenticated while the UI
        // is on SignIn. End that identity before accepting new credentials.
        await this.signOutIdentity(generation);
        this.guard(generation, null)();
        const result = await request();
        assertAuthStorageReady();
        if (!this.valid(generation)) throw new Error('Session changed');
        const uid = currentUid();
        this.observedUid = uid;
        if (result.error) {
          if (uid) {
            await this.endFailedSession(
              generation,
              new InitializationStageError('Hồ sơ tài khoản', result.error),
            );
          } else {
            authState().transition('unauthenticated');
            setLoading(false);
            showToast({ type: 'error', text2: result.error.message });
          }
          return result;
        }
        if (!uid || !result.data) throw new Error(recoveryMessage);
        if (responseUid(result.data) !== uid) {
          throw new Error('Session changed');
        }
        authState().transition('initializing', uid);
        const assertActive = this.guard(generation, uid);
        await this.prepare(uid, assertActive, onboarding(result.data));
        assertActive();
        return result;
      } catch (error) {
        if (this.valid(generation)) await this.endFailedSession(generation, error);
        return { data: null, error: new FirebaseError('session/not-ready', recoveryMessage) };
      } finally {
        this.finish(generation);
        this.reconcileIdentity();
      }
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
    if (!this.active || !this.checkStorage(true)) return;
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
      if (this.valid(generation) && this.checkStorage() && currentUid() === userId) {
        authState().transition('initializing', userId);
        await this.endFailedSession(generation, error);
      }
    } finally {
      this.finish(generation);
      this.reconcileIdentity();
    }
  };

  private reconcileIdentity() {
    if (!this.active || !this.checkStorage() || this.interactive) return;
    const uid = currentUid();
    if (uid !== this.observedUid) {
      this.observedUid = uid;
      void this.restore(uid);
    }
  }

  appLogout = async () => {
    if (!this.active || !this.checkStorage(true) || this.interactive) return;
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
            databaseId: owner.databaseId,
            cleanupPending: true,
            dataCleared: owner.dataCleared,
          };
          resetUserState(pending);
          if (!pending.dataCleared) {
            if (!pending.databaseId) throw new Error(ownershipMessage);
            const databaseId = await initializeDatabase();
            assertActive();
            if (databaseId !== pending.databaseId) throw new Error(ownershipMessage);
            await clearDatabase(databaseId);
            assertActive();
            authState().setLocalData({ ...pending, dataCleared: true });
          }
        } else {
          // The explicit logout must never delete data whose owner cannot be verified.
          resetUserState(owner);
        }
        assertActive();
        const { error } = await firebase.signOut();
        assertAuthStorageReady();
        if (error) throw error;
        if (!this.valid(generation) || currentUid()) throw new Error('Session changed');
        if (owner?.userId === uid) authState().setLocalData(null);
        this.observedUid = null;
        authState().transition('unauthenticated');
        if (!authState().localData) useAuthStore.persist.clearStorage();
      });
    } catch (error) {
      if (this.valid(generation) && this.checkStorage()) {
        this.observedUid = currentUid();
        authState().transition('unauthenticated');
        setLoading(false);
        showToast({ type: 'error', text2: cleanupMessage, visibilityTime: 5000 });
      }
    } finally {
      this.finish(generation);
      this.reconcileIdentity();
    }
  };
}
