import {
  isSettingsStorageReady,
  resetSettingsInMemory,
  useSettingsStore,
} from 'modules/settings/store';
import {
  isAccountStorageReady,
  resetAccountInMemory,
  useAccountStore,
} from 'modules/account/store';
import { assertAuthStorageReady, useAuthStore, type LocalData } from 'modules/auth/store';
import {
  isCategoryStorageReady,
  resetCategoriesInMemory,
  useCategoryStore,
} from 'modules/category/store';
import { useTransactionStore } from 'modules/transaction/store';
import { useFinancialStatementStore } from 'modules/report/store';
import { MMKV_KEY, removeItem, StorageError } from 'core/storage';
import { logger } from 'core/logger';

function resetPreference(
  isReady: () => boolean,
  resetPersisted: () => void,
  resetInMemory: () => void,
) {
  if (isReady()) {
    try {
      resetPersisted();
      return;
    } catch (error) {
      if (!(error instanceof StorageError) || isReady()) throw error;
    }
  }
  // A protected preference is optional for the session; discard only its
  // in-memory copy and keep the unreadable bytes for a verified recovery.
  resetInMemory();
}

export function resetUserState(retainedLocalData: LocalData | null = null) {
  assertAuthStorageReady();
  const auth = useAuthStore.getState();
  // Leave Main before resetting state its screens consume. Ownership changes
  // must be persisted before resetting features or allowing database cleanup.
  auth.transition('initializing');
  auth.resetAuth(retainedLocalData);
  if (!retainedLocalData) useAuthStore.persist.clearStorage();

  resetPreference(
    isSettingsStorageReady,
    () => {
      useSettingsStore.getState().resetSettings();
      useSettingsStore.persist.clearStorage();
    },
    resetSettingsInMemory,
  );
  resetPreference(
    isAccountStorageReady,
    () => {
      useAccountStore.getState().resetAccount();
      useAccountStore.persist.clearStorage();
    },
    resetAccountInMemory,
  );
  resetPreference(
    isCategoryStorageReady,
    () => {
      useCategoryStore.getState().resetCategories();
      useCategoryStore.persist.clearStorage();
    },
    resetCategoriesInMemory,
  );
  useTransactionStore.getState().resetTransactions();
  useFinancialStatementStore.getState().resetStatement();
  try {
    removeItem(MMKV_KEY.LEGACY_LEND_BORROW_ID);
  } catch (error) {
    if (!(error instanceof StorageError)) throw error;
    // This obsolete preference is not ownership evidence. An unconfirmed
    // removal must not make the app abandon a verified session.
    logger.warn('storage.legacyPreference.removeFailed', error);
  }
}
