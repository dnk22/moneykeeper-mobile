import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { MMKV_KEY } from 'core/storage/const';
import {
  isPlainRecord,
  reportHydrationError,
  zustandStorage,
} from 'core/storage/zustand.adapter';
import defaults from '../constants/settings.defaults';
import type { DeepPartial, TSettings } from '../types/settings.types';
import { mergeSettings, withoutPin } from '../utils/settings.utils';

type SettingsStore = {
  settings: TSettings;
  ownerId: string | null;
  updateSettings: (patch: DeepPartial<TSettings>) => void;
  resetSettings: () => void;
};

export const useSettingsStore = create<SettingsStore>()(
  persist<
    SettingsStore,
    [],
    [],
    { ownerId: string | null; settings: ReturnType<typeof withoutPin> }
  >(
    (set, get) => ({
      settings: defaults,
      ownerId: null,
      updateSettings: (patch) => {
        const current = get().settings;
        const settings = mergeSettings(current, patch);
        if (settings !== current) set({ settings });
      },
      resetSettings: () => set({ settings: defaults, ownerId: null }),
    }),
    {
      name: MMKV_KEY.SETTINGS,
      version: 1,
      storage: createJSONStorage(() => zustandStorage),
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
      onRehydrateStorage: () => reportHydrationError,
    },
  ),
);
