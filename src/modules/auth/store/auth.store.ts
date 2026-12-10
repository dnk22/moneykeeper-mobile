import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { MMKV_KEY } from 'core/storage/const';
import { isPlainRecord, reportHydrationError, zustandStorage } from 'core/storage/zustand.adapter';

export type AuthStatus = 'initializing' | 'unauthenticated' | 'authenticating' | 'authenticated';
type Onboarding = { userId: string; isCompleted: boolean };
export type LocalData = {
  userId: string;
  isReady: boolean;
  databaseId?: string;
  cleanupPending?: boolean;
  dataCleared?: boolean;
};

type AuthStore = {
  status: AuthStatus;
  userId: string | null;
  onboarding: Onboarding | null;
  localData: LocalData | null;
  transition: (status: AuthStatus, userId?: string | null) => void;
  setOnboarding: (onboarding: Onboarding) => void;
  setLocalData: (localData: LocalData | null) => void;
  resetAuth: () => void;
};

function readOwner(value: unknown) {
  return isPlainRecord(value) && typeof value.userId === 'string' && value.userId
    ? value.userId
    : null;
}

export const useAuthStore = create<AuthStore>()(
  persist<AuthStore, [], [], Pick<AuthStore, 'onboarding' | 'localData'>>(
    (set) => ({
      status: 'initializing',
      userId: null,
      onboarding: null,
      localData: null,
      transition: (status, userId = null) => set({ status, userId }),
      setOnboarding: (onboarding) => set({ onboarding }),
      setLocalData: (localData) => set({ localData }),
      resetAuth: () =>
        set({ status: 'initializing', userId: null, onboarding: null, localData: null }),
    }),
    {
      name: MMKV_KEY.AUTH,
      version: 1,
      storage: createJSONStorage(() => zustandStorage),
      partialize: ({ onboarding, localData }) => ({ onboarding, localData }),
      merge: (value, current) => {
        if (!isPlainRecord(value)) return current;
        const { onboarding, localData } = value;
        const onboardingUid = readOwner(onboarding);
        const localUid = readOwner(localData);
        return {
          ...current,
          onboarding:
            onboardingUid &&
            isPlainRecord(onboarding) &&
            typeof onboarding.isCompleted === 'boolean'
              ? { userId: onboardingUid, isCompleted: onboarding.isCompleted }
              : null,
          localData:
            localUid && isPlainRecord(localData) && typeof localData.isReady === 'boolean'
              ? {
                  userId: localUid,
                  isReady: localData.isReady,
                  ...(typeof localData.databaseId === 'string' &&
                  /^[0-9a-f]{32}$/.test(localData.databaseId)
                    ? { databaseId: localData.databaseId }
                    : {}),
                  cleanupPending: localData.cleanupPending === true,
                  dataCleared: localData.dataCleared === true,
                }
              : null,
        };
      },
      onRehydrateStorage: () => reportHydrationError,
    },
  ),
);
