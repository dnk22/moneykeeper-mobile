import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { MMKV_KEY, StorageError } from 'core/storage';
import { createZustandStorage } from 'core/storage/adapters/zustand.adapter';
import { isPlainRecord, isRecordKey } from 'core/utils/record';

type CategoryStore = {
  lendBorrowData: Record<string, string>;
  setLendBorrowData: (data: Record<string, string>) => void;
  resetCategories: () => void;
};

type PersistedCategories = Pick<CategoryStore, 'lendBorrowData'>;

function isMappingEntry(entry: [string, unknown]): entry is [string, string] {
  return isRecordKey(entry[0]) && typeof entry[1] === 'string';
}

function readMapping(value: unknown): Record<string, string> {
  if (!isPlainRecord(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(isMappingEntry));
}

const categoryStorage = createZustandStorage<PersistedCategories>(
  (value) =>
    isPlainRecord(value) &&
    (value.lendBorrowData === undefined ||
      (isPlainRecord(value.lendBorrowData) &&
        Object.entries(value.lendBorrowData).every(isMappingEntry))),
);
export const isCategoryStorageReady = categoryStorage.isReady;

let setInMemory: (state: PersistedCategories) => void;

export const useCategoryStore = create<CategoryStore, [['zustand/persist', PersistedCategories]]>(
  (setMemoryState, get, api) => {
    setInMemory = setMemoryState;
    return persist<CategoryStore, [], [], PersistedCategories>(
      (set) => ({
        lendBorrowData: {},
        setLendBorrowData: (data) => set({ lendBorrowData: readMapping(data) }),
        resetCategories: () => set({ lendBorrowData: {} }),
      }),
      {
        name: MMKV_KEY.CATEGORIES,
        version: 1,
        storage: categoryStorage.storage,
        partialize: ({ lendBorrowData }) => ({ lendBorrowData }),
        merge: (value, current) =>
          isPlainRecord(value)
            ? { ...current, lendBorrowData: readMapping(value.lendBorrowData) }
            : current,
        onRehydrateStorage: categoryStorage.onRehydrateStorage,
      },
    )(setMemoryState, get, api);
  },
);

export function setLendBorrowDataForSession(data: Record<string, string>) {
  if (!isCategoryStorageReady()) {
    setInMemory({ lendBorrowData: readMapping(data) });
    return;
  }

  try {
    useCategoryStore.getState().setLendBorrowData(data);
  } catch (error) {
    if (!(error instanceof StorageError)) throw error;
    // Persist already applied this metadata in memory before its disk write failed.
  }
}

export function resetCategoriesInMemory() {
  setInMemory({ lendBorrowData: {} });
}
