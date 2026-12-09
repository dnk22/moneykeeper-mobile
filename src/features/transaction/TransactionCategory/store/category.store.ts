import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { MMKV_KEY } from 'services/storage/const';
import {
  isPlainRecord,
  isRecordKey,
  reportHydrationError,
  zustandStorage,
} from 'services/storage/zustand.adapter';

type CategoryStore = {
  lendBorrowData: Record<string, string>;
  setLendBorrowData: (data: Record<string, string>) => void;
  resetCategories: () => void;
};

function readMapping(value: unknown): Record<string, string> {
  if (!isPlainRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => isRecordKey(entry[0]) && typeof entry[1] === 'string',
    ),
  );
}

export const useCategoryStore = create<CategoryStore>()(
  persist<CategoryStore, [], [], Pick<CategoryStore, 'lendBorrowData'>>(
    (set) => ({
      lendBorrowData: {},
      setLendBorrowData: (data) => set({ lendBorrowData: readMapping(data) }),
      resetCategories: () => set({ lendBorrowData: {} }),
    }),
    {
      name: MMKV_KEY.CATEGORIES,
      version: 1,
      storage: createJSONStorage(() => zustandStorage),
      partialize: ({ lendBorrowData }) => ({ lendBorrowData }),
      merge: (value, current) =>
        isPlainRecord(value)
          ? { ...current, lendBorrowData: readMapping(value.lendBorrowData) }
          : current,
      onRehydrateStorage: () => reportHydrationError,
    },
  ),
);
