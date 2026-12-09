import { create } from 'zustand';

type AppStore = {
  appLoading: boolean;
  setAppLoading: (appLoading: boolean) => void;
  resetApp: () => void;
};

export const useAppStore = create<AppStore>((set) => ({
  appLoading: false,
  setAppLoading: (appLoading) => set({ appLoading }),
  resetApp: () => set({ appLoading: false }),
}));
