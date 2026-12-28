import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { create } from 'zustand';

import type { User } from '@/types/api';
import { removeDeviceLock } from '@/services/device-lock';
import { useLockStore } from '@/stores/lock-store';

const TOKEN_KEY = 'personal_assistant_token';
const USER_KEY = 'personal_assistant_user';

async function readValue(key: string) {
  if (Platform.OS === 'web') return globalThis.localStorage?.getItem(key) ?? null;
  return SecureStore.getItemAsync(key);
}

async function saveValue(key: string, value: string | null) {
  if (Platform.OS === 'web') {
    if (value === null) globalThis.localStorage?.removeItem(key);
    else globalThis.localStorage?.setItem(key, value);
    return;
  }
  if (value === null) await SecureStore.deleteItemAsync(key);
  else await SecureStore.setItemAsync(key, value);
}

type AuthState = {
  token: string | null;
  user: User | null;
  isHydrated: boolean;
  hydrationError: string | null;
  hydrate: () => Promise<void>;
  setSession: (token: string, user: User) => Promise<void>;
  updateUser: (user: User) => Promise<void>;
  clearSession: () => Promise<void>;
};

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  user: null,
  isHydrated: false,
  hydrationError: null,
  hydrate: async () => {
    if (get().isHydrated && !get().hydrationError) return;
    try {
      const [token, rawUser] = await Promise.all([readValue(TOKEN_KEY), readValue(USER_KEY)]);
      const user = rawUser ? JSON.parse(rawUser) as User : null;
      set({ token: user ? token : null, user: token ? user : null, isHydrated: true, hydrationError: null });
    } catch { set({ isHydrated: true, hydrationError: 'Sesi tersimpan belum dapat dibaca. Coba lagi untuk membuka akunmu.' }); }
  },
  setSession: async (token, user) => {
    await Promise.all([saveValue(TOKEN_KEY, token), saveValue(USER_KEY, JSON.stringify(user))]);
    set({ token, user, hydrationError: null });
  },
  clearSession: async () => {
    const owner = get().user?.id;
    await Promise.all([saveValue(TOKEN_KEY, null), saveValue(USER_KEY, null), owner === undefined ? Promise.resolve() : removeDeviceLock(owner)]);
    useLockStore.getState().reset();
    set({ token: null, user: null, hydrationError: null });
  },
  updateUser: async (user) => {
    if (!get().token || get().user?.id !== user.id) return;
    await saveValue(USER_KEY, JSON.stringify(user));
    if (get().token && get().user?.id === user.id) set({ user });
  },
}));
