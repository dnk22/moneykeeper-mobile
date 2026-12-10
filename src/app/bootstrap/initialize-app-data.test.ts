import { ACCOUNTS, BALANCE, BANKS, CONTACT, SYNC_QUEUE } from 'core/database/constants';
import { database } from 'core/database/index';
import { FB_PATH } from 'core/firebase/database/database.paths';
import { readDefaultData, readUserData } from 'core/firebase/database/database.client';
import { balanceLocalQuery } from 'modules/balance/repositories/local';
import { categoriesLocalQuery } from 'modules/category/repositories/local';
import { useSettingsStore } from 'modules/settings/store';
import { useCategoryStore } from 'modules/category/store';
import { TRANSACTION_LEND_BORROW_NAME } from 'modules/category/constants';
import initializeAppData, { hasLocalData, restoreCategoryMapping } from './initialize-app-data';

jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({ getString: jest.fn(), set: jest.fn(), remove: jest.fn() }),
}));
jest.mock('core/database/index', () => ({
  database: {
    batch: jest.fn(),
    collections: {
      get: () => ({
        prepareCreate: (prepare: (row: { _raw: { id: string } }) => void) => {
          const row = { _raw: { id: '' } };
          prepare(row);
          return row;
        },
        query: () => ({ unsafeFetchRaw: async () => [] }),
      }),
    },
    read: (work: () => Promise<unknown>) => work(),
    write: (work: () => Promise<unknown>) => work(),
    get: (table: string) => ({
      query: () => ({ unsafeFetchRaw: () => mockReadLocalRows(table) }),
    }),
  },
}));
jest.mock('core/database/models', () => ({}));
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

const mockReadLocalRows = jest.fn<Promise<{ present: number }[]>, [string]>();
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
  jest.mocked(database.batch).mockImplementation(async (...records) => {
    events.push('account and transaction batch');
    expect(records).toMatchObject([{ _raw: { id: 'a-1' } }, { _raw: { id: 't-1' } }]);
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
    'account and transaction batch',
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
    original: new Error('Failed to initialize categories: category source unavailable'),
  });
  expect(getUserPath.mock.calls).toEqual([['synthetic-user', FB_PATH.BANKS]]);
  expect(database.batch).not.toHaveBeenCalled();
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
  mockReadLocalRows.mockImplementation(async (table) => [
    { present: Number(table === SYNC_QUEUE) },
  ]);

  await expect(hasLocalData()).resolves.toBe(true);

  expect(mockReadLocalRows.mock.calls).toEqual(
    [ACCOUNTS, BALANCE, BANKS, CONTACT, SYNC_QUEUE].map((table) => [table]),
  );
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
