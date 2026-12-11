import { MMKV_KEY, StorageError } from 'core/storage';
import {
  isAccountStorageReady,
  resetAccountInMemory,
  useAccountStore,
} from 'modules/account/store';
import {
  isCategoryStorageReady,
  resetCategoriesInMemory,
  setLendBorrowDataForSession,
  useCategoryStore,
} from 'modules/category/store';
import {
  isSettingsStorageReady,
  resetSettingsInMemory,
  setSettingsOwnerForSession,
  updateSettingsForSession,
  useSettingsStore,
} from 'modules/settings/store';

jest.mock('react-native-mmkv', () => {
  const values = new Map<string, string>();
  const set = jest.fn((key: string, value: string) => values.set(key, value));
  const remove = jest.fn((key: string) => values.delete(key));
  return {
    createMMKV: () => ({
      contains: (key: string) => values.has(key),
      getString: (key: string) => values.get(key),
      set,
      remove,
    }),
    fixture: { values, set, remove },
  };
});

const { fixture } = jest.requireMock<{
  fixture: {
    values: Map<string, string>;
    set: jest.Mock<Map<string, string>, [string, string]>;
    remove: jest.Mock<boolean, [string]>;
  };
}>('react-native-mmkv');
const { values: mockValues, set: mockSet, remove: mockRemove } = fixture;

const encode = (state: unknown, version = 1) => JSON.stringify({ state, version });

beforeEach(async () => {
  // Every case starts from genuinely valid bytes, including after a prior locked read.
  mockValues.clear();
  mockValues.set(MMKV_KEY.SETTINGS, encode({ ownerId: null, settings: {} }));
  mockValues.set(MMKV_KEY.ACCOUNTS, encode({ accountStatementInfo: {} }));
  mockValues.set(MMKV_KEY.CATEGORIES, encode({ lendBorrowData: {} }));
  await Promise.all([
    useSettingsStore.persist.rehydrate(),
    useAccountStore.persist.rehydrate(),
    useCategoryStore.persist.rehydrate(),
  ]);
  mockSet.mockClear();
  mockRemove.mockClear();
});

it('hydrates v1 preferences synchronously, preserves partial settings and writes no PIN', () => {
  mockValues.set(
    MMKV_KEY.SETTINGS,
    encode({
      ownerId: 'fixture-owner',
      settings: {
        config: { hideBalance: true },
        appearance: { color: 99 },
        security: { biometricEnabled: true, pinCode: 'fixture-pin' },
      },
    }),
  );
  mockValues.set(
    MMKV_KEY.ACCOUNTS,
    encode({ accountStatementInfo: { fixture: { statementDate: 1, paymentDate: 2 } } }),
  );
  mockValues.set(MMKV_KEY.CATEGORIES, encode({ lendBorrowData: { fixture: 'fixture-label' } }));

  void useSettingsStore.persist.rehydrate();
  void useAccountStore.persist.rehydrate();
  void useCategoryStore.persist.rehydrate();

  expect(isSettingsStorageReady() && isAccountStorageReady() && isCategoryStorageReady()).toBe(
    true,
  );
  expect(useSettingsStore.getState()).toMatchObject({
    ownerId: 'fixture-owner',
    settings: {
      config: { hideBalance: true, dateFormat: 'DD/MM/YYYY' },
      security: { biometricEnabled: true, pinCode: '' },
    },
  });
  expect(useAccountStore.getState().accountStatementInfo).toEqual({
    fixture: { statementDate: 1, paymentDate: 2 },
  });
  expect(useCategoryStore.getState().lendBorrowData).toEqual({ fixture: 'fixture-label' });
  expect(mockSet).not.toHaveBeenCalled();

  useSettingsStore.getState().updateSettings({ config: { hideBalance: false } });
  const raw = mockValues.get(MMKV_KEY.SETTINGS);
  expect(raw).toContain('"version":1');
  expect(raw).not.toContain('pinCode');
  expect(raw).not.toContain('updateSettings');
});

it('keeps corrupt preference bytes while still allowing App session metadata in memory', async () => {
  const badSettings = encode({ settings: { config: { hideBalance: 'not-a-boolean' } } });
  const badAccounts = encode({ accountStatementInfo: { fixture: { statementDate: 1 } } });
  const badCategories = encode({ lendBorrowData: { fixture: 'future-version' } }, 2);
  mockValues.set(MMKV_KEY.SETTINGS, badSettings);
  mockValues.set(MMKV_KEY.ACCOUNTS, badAccounts);
  mockValues.set(MMKV_KEY.CATEGORIES, badCategories);

  const info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  try {
    await Promise.all([
      useSettingsStore.persist.rehydrate(),
      useAccountStore.persist.rehydrate(),
      useCategoryStore.persist.rehydrate(),
    ]);
    expect(isSettingsStorageReady() || isAccountStorageReady() || isCategoryStorageReady()).toBe(
      false,
    );
    expect(info).toHaveBeenCalledTimes(3);

    expect(() => useSettingsStore.getState().resetSettings()).toThrow(StorageError);
    expect(() => useAccountStore.persist.clearStorage()).toThrow(StorageError);
    expect(() => useCategoryStore.getState().setLendBorrowData({ fixture: 'strict' })).toThrow(
      StorageError,
    );

    setSettingsOwnerForSession('fixture-active-owner');
    updateSettingsForSession({ config: { hideBalance: true } });
    setLendBorrowDataForSession({ fixture: 'restored-by-bootstrap' });
    expect(useSettingsStore.getState()).toMatchObject({
      ownerId: 'fixture-active-owner',
      settings: { config: { hideBalance: true } },
    });
    expect(useCategoryStore.getState().lendBorrowData).toEqual({
      fixture: 'restored-by-bootstrap',
    });

    resetSettingsInMemory();
    resetAccountInMemory();
    resetCategoriesInMemory();
    expect(useSettingsStore.getState().ownerId).toBeNull();
    expect(useAccountStore.getState().accountStatementInfo).toEqual({});
    expect(useCategoryStore.getState().lendBorrowData).toEqual({});
    expect(mockSet).not.toHaveBeenCalled();
    expect(mockRemove).not.toHaveBeenCalled();
    expect(mockValues.get(MMKV_KEY.SETTINGS)).toBe(badSettings);
    expect(mockValues.get(MMKV_KEY.ACCOUNTS)).toBe(badAccounts);
    expect(mockValues.get(MMKV_KEY.CATEGORIES)).toBe(badCategories);
  } finally {
    info.mockRestore();
  }
});

it('uses memory-only session settings after the first failed preference write', () => {
  const oldSettings = mockValues.get(MMKV_KEY.SETTINGS);
  mockSet.mockImplementationOnce(() => {
    throw new Error('synthetic native failure');
  });

  setSettingsOwnerForSession('fixture-owner');
  expect(isSettingsStorageReady()).toBe(false);
  updateSettingsForSession({ config: { hideBalance: true } });

  expect(mockSet).toHaveBeenCalledTimes(1);
  expect(mockValues.get(MMKV_KEY.SETTINGS)).toBe(oldSettings);
  expect(useSettingsStore.getState()).toMatchObject({
    ownerId: 'fixture-owner',
    settings: { config: { hideBalance: true } },
  });
});
