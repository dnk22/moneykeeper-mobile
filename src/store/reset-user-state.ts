import { useSettingsStore } from 'features/Settings/store/settings.store';
import { useAccountStore } from 'features/account/store/account.store';
import { useAuthStore, type LocalData } from 'features/Auth/store/auth.store';
import { useCategoryStore } from 'features/transaction/TransactionCategory/store/category.store';
import { useTransactionStore } from 'features/transaction/store/transaction.store';
import { useFinancialStatementStore } from 'features/Report/FinancialStatement/store/financial-statement.store';
import { storageService } from 'services/storage';
import { MMKV_KEY } from 'services/storage/const';

export function resetUserState(retainedLocalData: LocalData | null = null) {
  // Transition away from Main before updating stores that its screens consume.
  if (retainedLocalData) {
    useAuthStore.setState({
      status: 'initializing',
      userId: null,
      onboarding: null,
      localData: retainedLocalData,
    });
  } else {
    useAuthStore.getState().resetAuth();
    useAuthStore.persist.clearStorage();
  }

  useSettingsStore.getState().resetSettings();
  useAccountStore.getState().resetAccount();
  useCategoryStore.getState().resetCategories();
  useTransactionStore.getState().resetTransactions();
  useFinancialStatementStore.getState().resetStatement();

  useSettingsStore.persist.clearStorage();
  useAccountStore.persist.clearStorage();
  useCategoryStore.persist.clearStorage();
  storageService.removeItem(MMKV_KEY.LEGACY_LEND_BORROW_ID);
}
