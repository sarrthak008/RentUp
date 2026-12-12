import { create } from 'zustand';

import { getDatabase } from '@/database';
import { getFirm } from '@/database/repositories/firm.repository';
import { getSettings, type AppSettings } from '@/database/repositories/settings.repository';
import type { Firm } from '@/types/models';

type AppState = {
  ready: boolean;
  bootError: string | null;
  firm: Firm | null;
  settings: AppSettings;
  initialize: () => Promise<void>;
  refreshFirm: () => Promise<void>;
  refreshSettings: () => Promise<void>;
};

export const useAppStore = create<AppState>((set, get) => ({
  ready: false,
  bootError: null,
  firm: null,
  settings: {},
  initialize: async () => {
    try {
      await getDatabase();
      const [firm, settings] = await Promise.all([getFirm(), getSettings()]);
      set({ firm, settings, ready: true, bootError: null });
    } catch (error) {
      set({
        ready: true,
        bootError: error instanceof Error ? error.message : 'The database could not be opened.',
      });
    }
  },
  refreshFirm: async () => {
    const firm = await getFirm();
    set({ firm });
  },
  refreshSettings: async () => {
    const settings = await getSettings();
    set({ settings });
  },
}));

export function useSetting(key: string): string {
  return useAppStore((state) => state.settings[key] ?? '');
}
