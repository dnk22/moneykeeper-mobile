import { create } from 'zustand';

type TransactionStore = {
  refreshVersion: number;
  refreshTransactions: () => void;
  resetTransactions: () => void;
};

export const useTransactionStore = create<TransactionStore>((set) => ({
  refreshVersion: 0,
  refreshTransactions: () => set(({ refreshVersion }) => ({ refreshVersion: refreshVersion + 1 })),
  resetTransactions: () => set({ refreshVersion: 0 }),
}));
