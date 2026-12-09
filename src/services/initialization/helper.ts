import { Q } from '@nozbe/watermelondb';
import { database } from 'core/database/index';
import { ACCOUNTS, BALANCE, BANKS, CONTACT, SYNC_QUEUE, TRANSACTION_CATEGORY, TRANSACTIONS } from 'core/database/constants';
import { categoriesLocalQuery } from 'database/querying/categories';
import { FirebaseDataSource } from 'services/firebase/appInit';
import { useSettingsStore } from 'features/Settings/store/settings.store';
import { mergeSettings, withoutPin } from 'features/Settings/store/settings.utils';
import { useCategoryStore } from 'features/transaction/TransactionCategory/store/category.store';
import { TRANSACTION_LEND_BORROW_NAME } from 'utils/constants';
import AppInitService from './index';
import { withInitializationStage } from './stage';

export async function hasLocalData() {
  const tables = [ACCOUNTS, BALANCE, BANKS, CONTACT, SYNC_QUEUE, TRANSACTION_CATEGORY, TRANSACTIONS];
  return database.read(async () => {
    for (const table of tables) {
      const [entry] = await database.get(table)
        .query(Q.unsafeSqlQuery(`SELECT EXISTS(SELECT 1 FROM "${table}") AS present`))
        .unsafeFetchRaw();
      if (entry.present) return true;
    }
    return false;
  });
}

export async function restoreCategoryMapping(assertActive: () => void) {
  assertActive();
  const store = useCategoryStore.getState();
  const names = Object.values(TRANSACTION_LEND_BORROW_NAME);
  if (names.every((name) => Object.values(store.lendBorrowData).includes(name))) return;

  const rows = await categoriesLocalQuery.getLendBorrowData();
  const mapping = Object.fromEntries(rows.map((row) => [row.id, row.categoryName]));
  assertActive();
  // Missing debt categories affect only the corresponding transaction actions.
  store.setLendBorrowData(mapping);
}

export default async function initializeAppData(assertActive: () => void) {
  const dataSource = new FirebaseDataSource(assertActive);
  await AppInitService.initializeApp(dataSource, assertActive);
  const settings = await withInitializationStage('Thiết lập ứng dụng', () =>
    dataSource.getAppSettings(),
  );
  await withInitializationStage('Danh mục vay và cho vay', () =>
    restoreCategoryMapping(assertActive),
  );
  assertActive();
  const previous = useSettingsStore.getState().settings;
  useSettingsStore.getState().updateSettings(withoutPin(mergeSettings(previous, settings)));
}
