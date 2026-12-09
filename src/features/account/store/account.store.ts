import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { MMKV_KEY } from 'services/storage/const';
import {
  isPlainRecord,
  isRecordKey,
  reportHydrationError,
  zustandStorage,
} from 'services/storage/zustand.adapter';

export type AccountStatement = { statementDate: number; paymentDate: number };
export type AccountStatementMap = Record<string, AccountStatement>;

type AccountStore = {
  accountStatementInfo: AccountStatementMap;
  updateAccountStatement: (patch: AccountStatementMap) => void;
  removeAccountStatement: (accountId: string) => void;
  resetAccount: () => void;
};

function readStatements(value: unknown): AccountStatementMap {
  if (!isPlainRecord(value)) return {};
  const result: AccountStatementMap = {};
  for (const [key, entry] of Object.entries(value)) {
    if (
      isRecordKey(key) &&
      isPlainRecord(entry) &&
      typeof entry.statementDate === 'number' &&
      Number.isFinite(entry.statementDate) &&
      typeof entry.paymentDate === 'number' &&
      Number.isFinite(entry.paymentDate)
    ) {
      result[key] = { statementDate: entry.statementDate, paymentDate: entry.paymentDate };
    }
  }
  return result;
}

export const useAccountStore = create<AccountStore>()(
  persist<AccountStore, [], [], Pick<AccountStore, 'accountStatementInfo'>>(
    (set) => ({
      accountStatementInfo: {},
      updateAccountStatement: (patch) =>
        set((state) => ({
          accountStatementInfo: { ...state.accountStatementInfo, ...readStatements(patch) },
        })),
      removeAccountStatement: (accountId) =>
        set((state) => {
          if (!Object.hasOwn(state.accountStatementInfo, accountId)) return state;
          const accountStatementInfo = { ...state.accountStatementInfo };
          delete accountStatementInfo[accountId];
          return { accountStatementInfo };
        }),
      resetAccount: () => set({ accountStatementInfo: {} }),
    }),
    {
      name: MMKV_KEY.ACCOUNTS,
      version: 1,
      storage: createJSONStorage(() => zustandStorage),
      partialize: ({ accountStatementInfo }) => ({ accountStatementInfo }),
      merge: (value, current) =>
        isPlainRecord(value)
          ? { ...current, accountStatementInfo: readStatements(value.accountStatementInfo) }
          : current,
      onRehydrateStorage: () => reportHydrationError,
    },
  ),
);
