import { sql } from 'drizzle-orm';
import { withDatabase } from 'core/database/client/database.client';
import {
  accountTable,
  balanceTable,
  bankTable,
  categoryTable,
  contactTable,
  syncQueueTable,
  transactionTable,
} from 'core/database/schema/database.schema';
import { categoriesLocalQuery } from 'modules/category/repositories/local';
import { updateSettingsForSession, useSettingsStore } from 'modules/settings/store';
import { mergeSettings, withoutPin } from 'modules/settings/utils';
import { setLendBorrowDataForSession, useCategoryStore } from 'modules/category/store';
import { TRANSACTION_LEND_BORROW_NAME } from 'modules/category/constants';
import { FirebaseDataSource } from './firebase-data-source';
import AppInitService from './index';
import { withInitializationStage } from './initialization-stage';

export async function hasLocalData() {
  const tables = [
    accountTable,
    balanceTable,
    bankTable,
    contactTable,
    syncQueueTable,
    categoryTable,
    transactionTable,
  ];
  return withDatabase(async (db) => {
    for (const table of tables) {
      const row = await db.get<{ present: number }>(
        sql`SELECT EXISTS(SELECT 1 FROM ${table}) AS present`,
      );
      if (!row) throw new Error('Unable to determine local database occupancy');
      if (row.present) return true;
    }
    return false;
  });
}

export async function restoreCategoryMapping(assertActive: () => void, refresh = false) {
  assertActive();
  const store = useCategoryStore.getState();
  const names = Object.values(TRANSACTION_LEND_BORROW_NAME);
  if (!refresh && names.every((name) => Object.values(store.lendBorrowData).includes(name))) return;

  const rows = await categoriesLocalQuery.getLendBorrowData();
  const mapping = Object.fromEntries(rows.map((row) => [row.id, row.categoryName]));
  assertActive();
  // Missing debt categories affect only the corresponding transaction actions.
  setLendBorrowDataForSession(mapping);
}

export default async function initializeAppData(assertActive: () => void) {
  const dataSource = new FirebaseDataSource(assertActive);
  await AppInitService.initializeApp(dataSource, assertActive);
  const settings = await withInitializationStage('Thiết lập ứng dụng', () =>
    dataSource.getAppSettings(),
  );
  await withInitializationStage('Danh mục vay và cho vay', () =>
    restoreCategoryMapping(assertActive, true),
  );
  assertActive();
  const previous = useSettingsStore.getState().settings;
  updateSettingsForSession(withoutPin(mergeSettings(previous, settings)));
}
