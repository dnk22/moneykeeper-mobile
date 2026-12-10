import { create } from 'zustand';
import type { StateCreator } from 'zustand';
import { persist } from 'zustand/middleware';
import { MMKV_KEY } from 'core/storage';
import { createZustandStorage } from 'core/storage/adapters/zustand.adapter';
import { isPlainRecord } from 'core/utils/record';

export type AuthStatus = 'initializing' | 'unauthenticated' | 'authenticating' | 'authenticated';
type Onboarding = { userId: string; isCompleted: boolean };
export type LocalData = {
  userId: string;
  isReady: boolean;
  databaseId?: string;
  cleanupPending?: boolean;
  dataCleared?: boolean;
};

type PersistedAuth = {
  onboarding: Onboarding | null;
  localData: LocalData | null;
};

type AuthStore = PersistedAuth & {
  status: AuthStatus;
  userId: string | null;
  transition: (status: AuthStatus, userId?: string | null) => void;
  setOnboarding: (onboarding: Onboarding) => void;
  setLocalData: (localData: LocalData | null) => void;
  resetAuth: (retainedLocalData?: LocalData | null) => void;
};

function isOwner(value: unknown): value is Record<string, unknown> & { userId: string } {
  return isPlainRecord(value) && typeof value.userId === 'string' && value.userId !== '';
}

function readOnboarding(value: unknown): Onboarding | undefined {
  if (!isOwner(value) || typeof value.isCompleted !== 'boolean') return;
  return { userId: value.userId, isCompleted: value.isCompleted };
}

function readLocalData(value: unknown): LocalData | undefined {
  if (!isOwner(value) || typeof value.isReady !== 'boolean') return;

  const { databaseId, cleanupPending, dataCleared } = value;
  if (
    'databaseId' in value &&
    (typeof databaseId !== 'string' || !/^[0-9a-f]{32}$/.test(databaseId))
  ) {
    return;
  }
  if ('cleanupPending' in value && typeof cleanupPending !== 'boolean') return;
  if ('dataCleared' in value && typeof dataCleared !== 'boolean') return;

  return {
    userId: value.userId,
    isReady: value.isReady,
    ...(typeof databaseId === 'string' ? { databaseId } : {}),
    ...(typeof cleanupPending === 'boolean' ? { cleanupPending } : {}),
    ...(typeof dataCleared === 'boolean' ? { dataCleared } : {}),
  };
}

function validatePersistedAuth(value: unknown): boolean {
  return (
    isPlainRecord(value) &&
    (value.onboarding === null || readOnboarding(value.onboarding) !== undefined) &&
    (value.localData === null || readLocalData(value.localData) !== undefined)
  );
}

const authPersistence = createZustandStorage<PersistedAuth>(validatePersistedAuth);
export const isAuthStorageReady = authPersistence.isReady;
export const isAuthStorageHydrating = authPersistence.isHydrating;
export const assertAuthStorageReady = authPersistence.assertReady;
export const subscribeAuthStorage = authPersistence.subscribe;

const selectPersistedAuth = ({ onboarding, localData }: AuthStore): PersistedAuth => ({
  onboarding,
  localData,
});

const authCreator: StateCreator<AuthStore, [], [['zustand/persist', PersistedAuth]]> = (
  set,
  get,
  api,
) =>
  persist<AuthStore, [], [], PersistedAuth>(
    () => {
      // Zustand's default writer publishes memory before persisting. Ownership
      // metadata must be durable before it can be observed or authorize work.
      function commit(patch: Partial<AuthStore>) {
        const snapshot = selectPersistedAuth({ ...get(), ...patch });
        authPersistence.storage.setItem(MMKV_KEY.AUTH, { state: snapshot, version: 1 });
        set(patch);
      }

      return {
        status: 'initializing',
        userId: null,
        onboarding: null,
        localData: null,
        transition(status, userId = null) {
          if (status === 'authenticated' || status === 'authenticating') assertAuthStorageReady();
          set({ status, userId });
        },
        setOnboarding: (onboarding) => commit({ onboarding }),
        setLocalData: (localData) => commit({ localData }),
        resetAuth: (localData = null) =>
          commit({ status: 'initializing', userId: null, onboarding: null, localData }),
      };
    },
    {
      name: MMKV_KEY.AUTH,
      version: 1,
      storage: authPersistence.storage,
      partialize: selectPersistedAuth,
      merge: (value, current) => ({
        ...current,
        onboarding: isPlainRecord(value) ? readOnboarding(value.onboarding) ?? null : null,
        localData: isPlainRecord(value) ? readLocalData(value.localData) ?? null : null,
      }),
      onRehydrateStorage: authPersistence.onRehydrateStorage,
    },
  )(set, get, api);

const authStore = create<AuthStore>()(authCreator);

// Raw external setState would use Zustand's post-publication writer. Publish
// only the verified actions and the persisted lifecycle used by App.
export const useAuthStore = Object.assign(
  <T>(select: (state: AuthStore) => T) => authStore(select),
  {
    getState: authStore.getState,
    subscribe: authStore.subscribe,
    persist: {
      clearStorage: authStore.persist.clearStorage,
      rehydrate: authStore.persist.rehydrate,
      hasHydrated: authStore.persist.hasHydrated,
    },
  },
);
