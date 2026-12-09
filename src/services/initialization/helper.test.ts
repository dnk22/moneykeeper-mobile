import initializeAppData, { restoreCategoryMapping } from './helper';
import AppInitService from './index';
import { categoriesLocalQuery } from 'database/querying/categories';
import { FirebaseDataSource } from 'services/firebase/appInit';
import { useSettingsStore } from 'features/Settings/store/settings.store';
import { useCategoryStore } from 'features/transaction/TransactionCategory/store/category.store';
import { TRANSACTION_LEND_BORROW_NAME } from 'utils/constants';

jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({ getString: jest.fn(), set: jest.fn(), remove: jest.fn() }),
}));
jest.mock('core/database/index', () => ({ database: {} }));
jest.mock('database/querying/categories', () => ({
  categoriesLocalQuery: { getLendBorrowData: jest.fn() },
}));
jest.mock('./index', () => ({
  __esModule: true,
  default: { initializeApp: jest.fn() },
}));
jest.mock('services/firebase/appInit', () => ({
  FirebaseDataSource: jest.fn(),
}));

const query = jest.mocked(categoriesLocalQuery.getLendBorrowData);
const rows = Object.values(TRANSACTION_LEND_BORROW_NAME).map((categoryName, index) => ({
  id: String(index),
  categoryName,
}));

beforeEach(() => {
  jest.resetAllMocks();
  useSettingsStore.getState().resetSettings();
  useCategoryStore.getState().resetCategories();
});

it('uses the canonical category IDs and applies settings without a dispatch argument', async () => {
  query.mockResolvedValue(rows);
  jest.mocked(FirebaseDataSource).mockImplementationOnce(
    () =>
      ({
        getAppSettings: jest.fn().mockResolvedValue({
          config: { hideBalance: true },
          transactions: { display: { income: false } },
          security: { pinCode: 'ignore' },
        }),
      } as unknown as FirebaseDataSource),
  );
  jest.mocked(AppInitService.initializeApp).mockResolvedValue(undefined);
  await initializeAppData(jest.fn());
  expect(useSettingsStore.getState().settings).toMatchObject({
    config: { hideBalance: true },
    transactions: { display: { income: false, expense: true } },
    security: { pinCode: '' },
  });
  const mapping = useCategoryStore.getState().lendBorrowData;
  for (const row of rows) expect(mapping[row.id]).toBe(row.categoryName);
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
