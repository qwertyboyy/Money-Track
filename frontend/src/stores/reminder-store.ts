import { create } from 'zustand';
import { readPreference, writePreference } from '@/services/preferences';
import { defaultReminderOptions, type ReminderOptions } from '@/utils/reminder-plan';

type ReminderState = {
  owner: number | null;
  hydrated: boolean;
  options: ReminderOptions;
  count: number;
  status: string | null;
  hydrate: (owner: number | null) => Promise<void>;
  update: (options: Partial<ReminderOptions>) => Promise<void>;
};

export const useReminderStore = create<ReminderState>((set, get) => ({
  owner: null, hydrated: false, options: defaultReminderOptions, count: 0, status: null,
  hydrate: async (owner) => {
    set({ owner, hydrated: false, options: defaultReminderOptions, count: 0, status: null });
    try {
      const raw = owner === null ? null : await readPreference(`nara_reminders_${owner}`);
      const value = raw ? JSON.parse(raw) : {};
      if (get().owner === owner) set({ options: {
        enabled: value.enabled === true,
        time: typeof value.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value.time) ? value.time : '09:00',
        leadDays: value.leadDays === 1 ? 1 : 0,
      } });
    } catch { if (get().owner === owner) set({ status: 'Pengaturan pengingat belum dapat dibaca.' }); }
    finally { if (get().owner === owner) set({ hydrated: true }); }
  },
  update: async (changes) => {
    const { owner, options } = get();
    if (owner === null) return;
    const next = { ...options, ...changes };
    await writePreference(`nara_reminders_${owner}`, JSON.stringify(next));
    if (get().owner === owner) set({ options: next, status: null });
  },
}));
