import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { MMKV_KEY, StorageError } from 'core/storage';
import { createZustandStorage } from 'core/storage/adapters/zustand.adapter';
import { isPlainRecord } from 'core/utils/record';
import defaults from '../constants/settings.defaults';
import type { DeepPartial, TSettings } from '../types/settings.types';
import { isStoredSettingsPatch, mergeSettings, withoutPin } from '../utils/settings.utils';

type SettingsFields = {
  settings: TSettings;
  ownerId: string | null;
};

type SettingsStore = SettingsFields & {
  updateSettings: (patch: DeepPartial<TSettings>) => void;
  resetSettings: () => void;
};

type PersistedSettings = { ownerId: string | null; settings: ReturnType<typeof withoutPin> };

const defaultState: SettingsFields = { settings: defaults, ownerId: null };
const settingsStorage = createZustandStorage<PersistedSettings>(
  (value) =>
    isPlainRecord(value) &&
    (value.ownerId === undefined || value.ownerId === null || typeof value.ownerId === 'string') &&
    (value.settings === undefined || isStoredSettingsPatch(value.settings)),
);
export const isSettingsStorageReady = settingsStorage.isReady;

let setInMemory: (state: Partial<SettingsFields>) => void;

export const useSettingsStore = create<SettingsStore, [['zustand/persist', PersistedSettings]]>(
  (setMemoryState, get, api) => {
    setInMemory = setMemoryState;
    return persist<SettingsStore, [], [], PersistedSettings>(
      (set, getState) => ({
        ...defaultState,
        updateSettings: (patch) => {
          const current = getState().settings;
          const settings = mergeSettings(current, patch);
          if (settings !== current) set({ settings });
        },
        resetSettings: () => set(defaultState),
      }),
      {
        name: MMKV_KEY.SETTINGS,
        version: 1,
        storage: settingsStorage.storage,
        partialize: ({ ownerId, settings }) => ({ ownerId, settings: withoutPin(settings) }),
        merge: (persisted, current) => {
          if (!isPlainRecord(persisted)) return current;
          const settings = mergeSettings(defaults, persisted.settings);
          return {
            ...current,
            ownerId: typeof persisted.ownerId === 'string' ? persisted.ownerId : null,
            settings: { ...settings, security: { ...settings.security, pinCode: '' } },
          };
        },
        onRehydrateStorage: settingsStorage.onRehydrateStorage,
      },
    )(setMemoryState, get, api);
  },
);

function applySessionSettings(state: Partial<SettingsFields>) {
  if (!isSettingsStorageReady()) {
    setInMemory(state);
    return;
  }

  try {
    useSettingsStore.setState(state);
  } catch (error) {
    if (!(error instanceof StorageError)) throw error;
    // Persist already applied this preference in memory before its disk write failed.
  }
}

export function setSettingsOwnerForSession(ownerId: string) {
  applySessionSettings({ ownerId });
}

export function updateSettingsForSession(patch: DeepPartial<TSettings>) {
  const current = useSettingsStore.getState().settings;
  const settings = mergeSettings(current, patch);
  if (settings !== current) applySessionSettings({ settings });
}

export function resetSettingsInMemory() {
  setInMemory(defaultState);
}
