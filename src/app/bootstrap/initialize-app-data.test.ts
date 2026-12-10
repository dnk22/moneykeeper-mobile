import { getTableName, is, Table } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import { upsertBootstrapAccount } from 'modules/account/repositories/local/account.repository';
import { upsertBootstrapTransaction } from 'modules/transaction/repositories/local/transaction.repository';
import { FB_PATH } from 'core/firebase/database/database.paths';
import { readDefaultData, readUserData } from 'core/firebase/database/database.client';
import { balanceLocalQuery } from 'modules/balance/repositories/local';
import { categoriesLocalQuery } from 'modules/category/repositories/local';
import { useSettingsStore } from 'modules/settings/store';
import { useCategoryStore } from 'modules/category/store';
import { TRANSACTION_LEND_BORROW_NAME } from 'modules/category/constants';
import initializeAppData, { hasLocalData, restoreCategoryMapping } from './initialize-app-data';

jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({
    getString: jest.fn(),
    set: jest.fn(),
    remove: jest.fn(() => false),
    contains: jest.fn(() => false),
  }),
}));
jest.mock('core/database/client/database.client', () => ({
  withDatabase: async (work: (db: { get: typeof mockReadLocalRows }) => Promise<unknown>) =>
    work({ get: mockReadLocalRows }),
  withDatabaseTransaction: async (work: (tx: object) => Promise<unknown>) => work(mockTransaction),
}));
jest.mock('modules/account/repositories/local/account.repository', () => ({
  upsertBootstrapAccount: jest.fn(),
}));
jest.mock('modules/transaction/repositories/local/transaction.repository', () => ({
  upsertBootstrapTransaction: jest.fn(),
}));
jest.mock('modules/bank/repositories/local/bank.repository', () => ({
  upsertInitialBanks: jest.fn(),
}));
jest.mock('modules/category/repositories/local/category.repository', () => ({
  upsertInitialCategories: jest.fn(),
}));
jest.mock('modules/balance/repositories/local', () => ({
  balanceLocalQuery: {
    updateBalance: jest.fn(),
    calculateBalanceAccountByDate: jest.fn(),
  },
}));
jest.mock('modules/category/repositories/local', () => ({
  categoriesLocalQuery: { getLendBorrowData: jest.fn() },
}));
jest.mock('core/firebase/database/database.paths', () => ({
  FB_PATH: {
    DEFAULT_DATA_BANKS: 'default_data/banks',
    DEFAULT_DATA_CATEGORIES: 'default_data/categories',
    BANKS: 'banks',
    SETTINGS: 'settings',
    ACCOUNTS: 'accounts',
    TRANSACTIONS: 'transactions',
  },
}));
jest.mock('core/firebase/auth/auth.client', () => ({ requireCurrentUid: () => 'synthetic-user' }));
jest.mock('core/firebase/database/database.client', () => ({
  readDefaultData: jest.fn(),
  readUserData: jest.fn(),
}));

const mockReadLocalRows = jest.fn<Promise<{ present: number }>, [SQL]>();
const mockTransaction = {};
const upsertAccount = jest.mocked(upsertBootstrapAccount);
const upsertTransaction = jest.mocked(upsertBootstrapTransaction);
const query = jest.mocked(categoriesLocalQuery.getLendBorrowData);
const getDefaultPath = jest.mocked(readDefaultData);
const getUserPath = jest.mocked(readUserData);
const remoteSettings = {
  config: { hideBalance: true },
  transactions: { display: { income: false } },
  security: { pinCode: 'ignore' },
};
const rows = Object.values(TRANSACTION_LEND_BORROW_NAME).map((categoryName, index) => ({
  id: String(index),
  categoryName,
  categoryType: 0,
  dictionaryKey: 0,
  remoteId: null,
  parentId: null,
  description: null,
  icon: null,
  isSystem: null,
  useCount: null,
  sortOrder: null,
  lastUseAt: null,
  _status: 'created' as const,
  _changed: '',
}));

beforeEach(() => {
  jest.resetAllMocks();
  useSettingsStore.getState().resetSettings();
  useCategoryStore.getState().resetCategories();
  getDefaultPath.mockResolvedValue(null);
  getUserPath.mockImplementation(async (_uid, path) =>
    path === FB_PATH.SETTINGS ? remoteSettings : null,
  );
});

it('uses the canonical category IDs and applies settings without a dispatch argument', async () => {
  query.mockResolvedValue(rows);
  await initializeAppData(jest.fn());
  expect(useSettingsStore.getState().settings).toMatchObject({
    config: { hideBalance: true },
    transactions: { display: { income: false, expense: true } },
    security: { pinCode: '' },
  });
  const mapping = useCategoryStore.getState().lendBorrowData;
  for (const row of rows) expect(mapping[row.id]).toBe(row.categoryName);
});

it('runs bootstrap reads and writes before mapping debt categories and applying settings', async () => {
  const events: string[] = [];
  getDefaultPath.mockImplementation(async (path) => {
    events.push(path);
    return null;
  });
  getUserPath.mockImplementation(async (_uid, path) => {
    events.push(path);
    const snapshots = {
      [FB_PATH.ACCOUNTS]: { 'a-1': { id: 'a-1', initialAmount: 100 } },
      [FB_PATH.TRANSACTIONS]: {
        't-1': { id: 't-1', accountId: 'a-1', amount: '-20', recordAt: 1234 },
      },
      [FB_PATH.SETTINGS]: remoteSettings,
    };
    return snapshots[path] ?? null;
  });
  upsertAccount.mockImplementation(async (tx, record) => {
    expect(tx).toBe(mockTransaction);
    expect(record.id).toBe('a-1');
    events.push('account batch write');
  });
  upsertTransaction.mockImplementation(async (tx, record) => {
    expect(tx).toBe(mockTransaction);
    expect(record.id).toBe('t-1');
    events.push('transaction batch write');
  });
  jest.mocked(balanceLocalQuery.updateBalance).mockImplementation(async () => {
    events.push('update balance');
    return true;
  });
  jest.mocked(balanceLocalQuery.calculateBalanceAccountByDate).mockImplementation(async () => {
    events.push('calculate balance');
    return true;
  });
  query.mockImplementation(async () => {
    events.push('restore debt mapping');
    expect(useSettingsStore.getState().settings.config.hideBalance).toBe(false);
    return rows;
  });

  await initializeAppData(jest.fn());

  expect(events).toEqual([
    FB_PATH.DEFAULT_DATA_BANKS,
    FB_PATH.BANKS,
    FB_PATH.DEFAULT_DATA_CATEGORIES,
    FB_PATH.ACCOUNTS,
    FB_PATH.TRANSACTIONS,
    'account batch write',
    'transaction batch write',
    'update balance',
    'update balance',
    'calculate balance',
    'calculate balance',
    FB_PATH.SETTINGS,
    'restore debt mapping',
  ]);
  expect(jest.mocked(balanceLocalQuery.updateBalance).mock.calls).toEqual([
    [{ accountId: 'a-1', openAmount: 100, closingAmount: 100 }],
    [{ transactionId: 't-1', accountId: 'a-1', movementAmount: -20, dateRecord: 1234 }],
  ]);
  expect(jest.mocked(balanceLocalQuery.calculateBalanceAccountByDate).mock.calls).toEqual([
    [{ accountId: 'a-1', date: 0 }],
    [{ accountId: 'a-1', date: 0 }],
  ]);
  expect(useSettingsStore.getState().settings.config.hideBalance).toBe(true);
});

it('does not read settings or restore debt mapping when a seed stage fails', async () => {
  getDefaultPath
    .mockResolvedValueOnce(null)
    .mockRejectedValueOnce(new Error('category source unavailable'));

  await expect(initializeAppData(jest.fn())).rejects.toMatchObject({
    name: 'InitializationStageError',
    stage: 'Danh mục giao dịch',
    original: new Error('category source unavailable'),
  });
  expect(getUserPath.mock.calls).toEqual([['synthetic-user', FB_PATH.BANKS]]);
  expect(upsertAccount).not.toHaveBeenCalled();
  expect(upsertTransaction).not.toHaveBeenCalled();
  expect(query).not.toHaveBeenCalled();
  expect(useSettingsStore.getState().settings.config.hideBalance).toBe(false);
});

it('does not apply settings or debt categories if the identity changes during mapping', async () => {
  let active = true;
  const stale = new Error('stale session');
  query.mockImplementation(async () => {
    active = false;
    return rows;
  });

  await expect(
    initializeAppData(() => {
      if (!active) throw stale;
    }),
  ).rejects.toMatchObject({ stage: 'Danh mục vay và cho vay', original: stale });
  expect(useCategoryStore.getState().lendBorrowData).toEqual({});
  expect(useSettingsStore.getState().settings.config.hideBalance).toBe(false);
});

it('counts pending sync records as local data, even with no account rows', async () => {
  const tablesRead: string[] = [];
  mockReadLocalRows.mockImplementation(async (query) => {
    const table = query.queryChunks.find((chunk) => is(chunk, Table));
    if (!table || !is(table, Table)) throw new Error('Expected a bound schema table');
    const name = getTableName(table);
    tablesRead.push(name);
    return { present: Number(name === 'sync_queue') };
  });

  await expect(hasLocalData()).resolves.toBe(true);
  expect(tablesRead).toEqual(['account', 'balance', 'bank', 'contact', 'sync_queue']);
});

it('restores available debt categories without blocking startup when one is missing', async () => {
  const available = rows.slice(1);
  query.mockResolvedValue(available);
  await expect(restoreCategoryMapping(jest.fn())).resolves.toBeUndefined();
  expect(useCategoryStore.getState().lendBorrowData).toEqual(
    Object.fromEntries(available.map((row) => [row.id, row.categoryName])),
  );
});

it('allows an empty debt category mapping without fabricating IDs', async () => {
  query.mockResolvedValue([]);
  await expect(restoreCategoryMapping(jest.fn())).resolves.toBeUndefined();
  expect(useCategoryStore.getState().lendBorrowData).toEqual({});
});

it('still propagates a real database query failure', async () => {
  query.mockRejectedValue(new Error('database unavailable'));
  await expect(restoreCategoryMapping(jest.fn())).rejects.toThrow('database unavailable');
});

it('rebuilds debt mapping from the new database instead of accepting a full legacy cache', async () => {
  const staleMapping = Object.fromEntries(rows.map((row) => ['old-' + row.id, row.categoryName]));
  useCategoryStore.getState().setLendBorrowData(staleMapping);
  query.mockResolvedValue(rows);
  await initializeAppData(jest.fn());
  expect(query).toHaveBeenCalledTimes(1);
  expect(useCategoryStore.getState().lendBorrowData).toEqual(
    Object.fromEntries(rows.map((row) => [row.id, row.categoryName])),
  );
});
