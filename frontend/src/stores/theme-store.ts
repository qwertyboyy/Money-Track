import { create } from 'zustand';
import { readPreference, writePreference } from '@/services/preferences';

export type Appearance = 'system' | 'light' | 'dark';
type ThemeState = {
  appearance: Appearance;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setAppearance: (appearance: Appearance) => Promise<void>;
};

export const useThemeStore = create<ThemeState>((set) => ({
  appearance: 'system', hydrated: false,
  hydrate: async () => {
    try {
      const saved = await readPreference('nara_appearance');
      set({ appearance: saved === 'light' || saved === 'dark' ? saved : 'system' });
    } finally { set({ hydrated: true }); }
  },
  setAppearance: async (appearance) => {
    await writePreference('nara_appearance', appearance);
    set({ appearance });
  },
}));
