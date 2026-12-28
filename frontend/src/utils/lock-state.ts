import type { StateCreator } from 'zustand/vanilla';
import { PinBlockedError } from './device-lock.ts';
import type { AppLock } from './account-lock';

export type LockState = {
  owner: number | null;
  ready: boolean;
  configured: boolean;
  locked: boolean;
  changing: boolean;
  biometric: boolean;
  biometricAvailable: boolean;
  blockedUntil: number;
  resetAvailable: boolean;
  needsMigration: boolean;
  error: string | null;
  epoch: number;
  hydrate: (owner: number) => Promise<void>;
  lock: () => void;
  suspend: () => void;
  resume: () => void;
  changePin: () => void;
  cancelChange: () => void;
  configurePin: (pin: string, oldPin?: string) => Promise<void>;
  resetPin: (pin: string) => Promise<void>;
  unlockPin: (pin: string) => Promise<boolean>;
  unlockBiometric: () => Promise<boolean>;
  setBiometric: (enabled: boolean) => Promise<boolean>;
  refreshBiometric: () => Promise<void>;
  reset: () => void;
};

const initial = { owner: null, ready: false, configured: false, locked: true, changing: false, biometric: false, biometricAvailable: false, blockedUntil: 0, resetAvailable: false, needsMigration: false, error: null };

export const APP_LOCK_DELAY_MS = 120_000;

export function createLockState(dependencies: { deviceLock: (owner: number) => AppLock; biometricAvailable: () => Promise<boolean>; now?: () => number }): StateCreator<LockState> {
  let active: AppLock | null = null;
  let backgroundAt: number | null = null;
  let resumeUnlocked = false;
  const now = dependencies.now ?? Date.now;
  const { deviceLock, biometricAvailable } = dependencies;
  return (set, get) => ({
    ...initial,
    epoch: 0,
    hydrate: async (owner) => {
      backgroundAt = null;
      resumeUnlocked = false;
      const lock = deviceLock(owner);
      active = lock;
      set({ ...initial, owner, epoch: get().epoch + 1 });
      try {
        const [record, available] = await Promise.all([lock.status(), biometricAvailable()]);
        if (active !== lock) return;
        set({ ready: true, configured: !!record, biometric: record?.biometric ?? false, biometricAvailable: available, blockedUntil: record?.blockedUntil ?? 0, resetAvailable: record?.resetAvailable ?? false, needsMigration: record?.needsMigration ?? false });
      } catch (error) {
        if (active === lock) set({ ready: true, error: error instanceof Error ? error.message : 'PIN akun belum dapat diperiksa. Periksa koneksi lalu coba lagi.' });
      }
    },
    lock: () => { backgroundAt = null; resumeUnlocked = false; set({ locked: true, changing: false, epoch: get().epoch + 1 }); },
    suspend: () => {
      if (backgroundAt !== null) return;
      const state = get();
      backgroundAt = now();
      resumeUnlocked = state.ready && state.configured && !state.locked && !state.changing && !state.error;
      set({ locked: true, changing: false, epoch: state.epoch + 1 });
    },
    resume: () => {
      if (backgroundAt === null) return;
      const elapsed = now() - backgroundAt;
      const state = get();
      const allowed = resumeUnlocked && elapsed >= 0 && elapsed <= APP_LOCK_DELAY_MS && state.ready && state.configured && !state.error;
      backgroundAt = null;
      resumeUnlocked = false;
      set({ locked: !allowed, epoch: state.epoch + 1 });
    },
    changePin: () => { backgroundAt = null; resumeUnlocked = false; set({ locked: true, changing: true, epoch: get().epoch + 1 }); },
    cancelChange: () => set({ changing: false, epoch: get().epoch + 1 }),
    configurePin: async (pin, oldPin) => {
      const lock = active;
      const epoch = get().epoch;
      if (!lock || get().error) throw new Error('Penyimpanan keamanan belum siap.');
      try { await lock.configurePin(pin, oldPin); }
      catch (error) { if (active === lock && error instanceof PinBlockedError) set({ blockedUntil: error.until }); throw error; }
      if (active === lock) {
        set({ configured: true, blockedUntil: 0, needsMigration: false, biometric: false });
        if (get().epoch === epoch) set({ locked: false, changing: false });
      }
    },
    resetPin: async (pin) => {
      const lock = active;
      const epoch = get().epoch;
      if (!lock?.resetPin || get().error) throw new Error('Login ulang terlebih dahulu untuk mengganti PIN yang lupa.');
      await lock.resetPin(pin);
      if (active !== lock) return;
      set({ configured: true, blockedUntil: 0, biometric: false, resetAvailable: false, needsMigration: false });
      if (get().epoch === epoch) set({ locked: false, changing: false });
    },
    unlockPin: async (pin) => {
      const lock = active;
      const epoch = get().epoch;
      if (!lock || get().error) return false;
      let success: boolean;
      try { success = await lock.verifyPin(pin); }
      catch (error) { if (active === lock && error instanceof PinBlockedError) set({ blockedUntil: error.until }); throw error; }
      const record = await lock.status();
      if (active !== lock || get().epoch !== epoch) return false;
      set({ blockedUntil: record?.blockedUntil ?? 0, biometric: record?.biometric ?? false, resetAvailable: record?.resetAvailable ?? false, needsMigration: record?.needsMigration ?? false });
      if (success && !get().changing) set({ locked: false });
      return success;
    },
    unlockBiometric: async () => {
      const lock = active;
      const epoch = get().epoch;
      if (!lock || get().changing || get().error) return false;
      const success = await lock.verifyBiometric();
      if (success && active === lock && get().epoch === epoch) set({ locked: false, blockedUntil: 0 });
      return success;
    },
    setBiometric: async (enabled) => {
      const lock = active;
      if (!lock || get().locked || get().error) throw new Error('Buka aplikasi dengan PIN terlebih dahulu.');
      const success = await lock.setBiometric(enabled);
      if (success && active === lock) set({ biometric: enabled });
      return success;
    },
    refreshBiometric: async () => {
      const lock = active;
      if (!lock) return;
      const available = await biometricAvailable();
      if (active === lock) set({ biometricAvailable: available });
    },
    reset: () => { active = null; backgroundAt = null; resumeUnlocked = false; set({ ...initial, epoch: get().epoch + 1 }); },
  });
}
