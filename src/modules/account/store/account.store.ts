import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { MMKV_KEY } from 'core/storage';
import { createZustandStorage } from 'core/storage/adapters/zustand.adapter';
import { isPlainRecord, isRecordKey } from 'core/utils/record';
import type { AccountStatementMap } from '../types/account.types';

type AccountStore = {
  accountStatementInfo: AccountStatementMap;
  updateAccountStatement: (patch: AccountStatementMap) => void;
  removeAccountStatement: (accountId: string) => void;
  resetAccount: () => void;
};

type PersistedAccount = Pick<AccountStore, 'accountStatementInfo'>;

function isStatement(entry: unknown): entry is AccountStatementMap[string] {
  return (
    isPlainRecord(entry) &&
    typeof entry.statementDate === 'number' &&
    Number.isFinite(entry.statementDate) &&
    typeof entry.paymentDate === 'number' &&
    Number.isFinite(entry.paymentDate)
  );
}

function readStatements(value: unknown): AccountStatementMap {
  if (!isPlainRecord(value)) return {};
  const result: AccountStatementMap = {};
  for (const [key, entry] of Object.entries(value)) {
    if (isRecordKey(key) && isStatement(entry)) {
      result[key] = { statementDate: entry.statementDate, paymentDate: entry.paymentDate };
    }
  }
  return result;
}

const accountStorage = createZustandStorage<PersistedAccount>(
  (value) =>
    isPlainRecord(value) &&
    (value.accountStatementInfo === undefined ||
      (isPlainRecord(value.accountStatementInfo) &&
        Object.entries(value.accountStatementInfo).every(
          ([key, entry]) => isRecordKey(key) && isStatement(entry),
        ))),
);
export const isAccountStorageReady = accountStorage.isReady;

let setInMemory: (state: PersistedAccount) => void;

export const useAccountStore = create<AccountStore, [['zustand/persist', PersistedAccount]]>(
  (setMemoryState, get, api) => {
    setInMemory = setMemoryState;
    return persist<AccountStore, [], [], PersistedAccount>(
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
        storage: accountStorage.storage,
        partialize: ({ accountStatementInfo }) => ({ accountStatementInfo }),
        merge: (value, current) =>
          isPlainRecord(value)
            ? { ...current, accountStatementInfo: readStatements(value.accountStatementInfo) }
            : current,
        onRehydrateStorage: accountStorage.onRehydrateStorage,
      },
    )(setMemoryState, get, api);
  },
);

export function resetAccountInMemory() {
  setInMemory({ accountStatementInfo: {} });
}
