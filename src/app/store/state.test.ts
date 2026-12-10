import { useSettingsStore } from 'modules/settings/store';
import defaults from 'modules/settings/constants/settings.defaults';
import { mergeSettings } from 'modules/settings/utils';
import { useAuthStore } from 'modules/auth/store';
import { useAccountStore } from 'modules/account/store';
import { useCategoryStore } from 'modules/category/store';
import { useTransactionStore } from 'modules/transaction/store';
import { useFinancialStatementStore } from 'modules/report/store';
import { storageService } from 'core/storage';
import { MMKV_KEY } from 'core/storage/const';
import { useAppStore } from './app.store';
import { resetUserState } from './reset-user-state';

jest.mock('react-native-mmkv', () => ({
  createMMKV: () => {
    const items = new Map();
    return {
      set: (key: string, value: string) => items.set(key, value),
      getString: (key: string) => items.get(key),
      remove: (key: string) => items.delete(key),
    };
  },
}));

beforeEach(() => {
  resetUserState();
  useAppStore.getState().resetApp();
});

it('patches settings with structural sharing, replaces arrays and ignores invalid external fields', () => {
  const input = JSON.parse(
    '{"appearance":{"darkMode":true,"auto":false,"homeWidgetOrder":[]},"config":{"dateFormat":"","hideBalance":true},"report":{"startMonthOfYear":0},"security":{"__proto__":{"polluted":true}},"unexpected":1}',
  );
  input.notification = { sound: undefined, time: null };
  const prior = mergeSettings(defaults, { report: { startMonthOfYear: 3 } });
  const merged = mergeSettings(prior, input);
  expect(merged.appearance).toMatchObject({ homeWidgetOrder: [], darkMode: true, auto: false });
  expect(merged.config).toMatchObject({ dateFormat: '', hideBalance: true });
  expect(merged.report.startMonthOfYear).toBe(0);
  expect(merged.notification).toBe(defaults.notification);
  expect(merged.security).toBe(defaults.security);
  expect(merged).not.toHaveProperty('unexpected');
  expect(merged.security).not.toHaveProperty('polluted');
  expect(input.appearance.homeWidgetOrder).toEqual([]);
  expect(defaults.appearance.homeWidgetOrder).toHaveLength(3);
  expect(mergeSettings(merged, { appearance: { darkMode: true, homeWidgetOrder: [] } })).toBe(
    merged,
  );
});

it('rehydrates real settings JSON with new defaults and excludes PIN and actions', async () => {
  useSettingsStore
    .getState()
    .updateSettings({ security: { pinCode: 'synthetic', biometricEnabled: true } });
  expect(storageService.getItem(MMKV_KEY.SETTINGS)).not.toContain('synthetic');
  storageService.setItem(
    MMKV_KEY.SETTINGS,
    JSON.stringify({
      version: 1,
      state: {
        ownerId: 'A',
        settings: { appearance: { darkMode: true }, security: { pinCode: 'discard' } },
      },
    }),
  );
  await useSettingsStore.persist.rehydrate();
  expect(useSettingsStore.getState()).toMatchObject({
    ownerId: 'A',
    settings: { appearance: { darkMode: true, auto: true }, security: { pinCode: '' } },
  });
  expect(typeof useSettingsStore.getState().updateSettings).toBe('function');
  useSettingsStore.getState().resetSettings();
  expect(useSettingsStore.getState().settings).toBe(defaults);
});

it('leaves malformed Zustand data recoverable without clearing unrelated storage', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  try {
    storageService.setItem(MMKV_KEY.SETTINGS, '{');
    await useSettingsStore.persist.rehydrate();
    expect(useSettingsStore.persist.hasHydrated()).toBe(false);
    expect(useSettingsStore.getState().settings).toBe(defaults);
    expect(warn).toHaveBeenCalled();
  } finally {
    warn.mockRestore();
  }
});

it('serializes only domain metadata, retains account map semantics, and clears keys after reset', async () => {
  const accounts = useAccountStore.getState();
  accounts.updateAccountStatement({ A: { statementDate: 5, paymentDate: 12 } });
  accounts.updateAccountStatement({ B: { statementDate: 6, paymentDate: 13 } });
  const saved = storageService.getItem(MMKV_KEY.ACCOUNTS);
  expect(saved).toBeDefined();
  accounts.removeAccountStatement('A');
  expect(useAccountStore.getState().accountStatementInfo).not.toHaveProperty('A');
  storageService.setItem(MMKV_KEY.ACCOUNTS, saved!);
  await useAccountStore.persist.rehydrate();
  expect(useAccountStore.getState().accountStatementInfo).toHaveProperty('A');
  useCategoryStore.getState().setLendBorrowData({ synthetic: 'Lend' });
  expect(storageService.getItem(MMKV_KEY.CATEGORIES)).toContain('synthetic');
  useAuthStore.getState().setOnboarding({ userId: 'A', isCompleted: true });
  useAuthStore.getState().transition('authenticated', 'A');
  expect(storageService.getItem(MMKV_KEY.AUTH)).not.toMatch(/status|authenticated/);
  storageService.setItem('unrelated', 'keep');
  resetUserState();
  for (const key of Object.values(MMKV_KEY)) expect(storageService.getItem(key)).toBeUndefined();
  expect(storageService.getItem('unrelated')).toBe('keep');
  expect(useAccountStore.getState().accountStatementInfo).toEqual({});
  expect(useCategoryStore.getState().lendBorrowData).toEqual({});
});

it('leaves Main before resetting Settings and retains only explicit auth cleanup metadata', () => {
  const retained = { userId: 'A', isReady: false, cleanupPending: true, dataCleared: true };
  useAuthStore.getState().setOnboarding({ userId: 'A', isCompleted: true });
  useAuthStore.getState().transition('authenticated', 'A');
  useSettingsStore.setState({ ownerId: 'A' });
  storageService.setItem('unrelated', 'keep');
  const observeSettingsReset = jest.fn(() => useAuthStore.getState().status);
  const unsubscribe = useSettingsStore.subscribe(observeSettingsReset);

  try {
    resetUserState(retained);
  } finally {
    unsubscribe();
  }

  expect(observeSettingsReset.mock.results).toEqual([{ type: 'return', value: 'initializing' }]);
  expect(useSettingsStore.getState().ownerId).toBeNull();
  expect(useAuthStore.getState()).toMatchObject({
    status: 'initializing',
    userId: null,
    onboarding: null,
    localData: retained,
  });
  expect(JSON.parse(storageService.getItem(MMKV_KEY.AUTH) ?? '{}')).toEqual({
    version: 1,
    state: { onboarding: null, localData: retained },
  });
  expect(storageService.getItem(MMKV_KEY.SETTINGS)).toBeUndefined();
  expect(storageService.getItem('unrelated')).toBe('keep');
});

it('keeps app loading, transaction counters and statement results in memory', () => {
  useAppStore.getState().setAppLoading(true);
  expect(useAppStore.getState().appLoading).toBe(true);
  useAppStore.getState().resetApp();
  expect(useAppStore.getState().appLoading).toBe(false);
  const transaction = useTransactionStore.getState();
  transaction.refreshTransactions();
  transaction.refreshTransactions();
  expect(useTransactionStore.getState().refreshVersion).toBe(2);
  const report = useFinancialStatementStore.getState();
  report.setDataSummary([{ value: 5, logo: null, data: [] }]);
  report.setDataDetail('selected');
  report.setPageView({ page: 1, resetLv2: false });
  expect(useFinancialStatementStore.getState().dataDetail).toBe('selected');
  report.setViewType(false);
  report.refreshStatement();
  expect(useFinancialStatementStore.getState()).toMatchObject({
    pageView: 0,
    dataDetail: '',
    refreshData: 1,
    dataSummary: [{ value: 5 }],
  });
  for (const key of Object.values(MMKV_KEY)) expect(storageService.getItem(key)).toBeUndefined();
  resetUserState();
  expect(useTransactionStore.getState().refreshVersion).toBe(0);
  expect(useFinancialStatementStore.getState().dataSummary).toEqual([]);
});

it('retains owner and cleanup markers while validating the readiness database ID', async () => {
  const databaseId = '123456789abcdef0123456789abcdef0';
  const marker = { userId: 'A', isReady: true, cleanupPending: true, dataCleared: false };

  useAuthStore.getState().setLocalData({ ...marker, databaseId });
  const saved = storageService.getItem(MMKV_KEY.AUTH);
  expect(saved).toBeDefined();
  useAuthStore.getState().setLocalData(null);
  storageService.setItem(MMKV_KEY.AUTH, saved ?? '');
  await useAuthStore.persist.rehydrate();
  expect(useAuthStore.getState().localData).toEqual({ ...marker, databaseId });

  for (const invalidId of [undefined, 'malformed']) {
    storageService.setItem(
      MMKV_KEY.AUTH,
      JSON.stringify({ version: 1, state: { localData: { ...marker, databaseId: invalidId } } }),
    );
    await useAuthStore.persist.rehydrate();
    expect(useAuthStore.getState().localData).toEqual(marker);
  }
});
