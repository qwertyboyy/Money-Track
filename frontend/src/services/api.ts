import { create, isAxiosError } from 'axios';

import { useAuthStore } from '@/stores/auth-store';
import { useLockStore } from '@/stores/lock-store';

export const api = create({
  baseURL: process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:8000/api',
  timeout: 60000,
  headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token && !config.headers.Authorization) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const token = useAuthStore.getState().token;
    if (error.response?.status === 401 && token && error.config?.headers?.Authorization === `Bearer ${token}`) {
      await useAuthStore.getState().clearSession();
    }
    if (error.response?.status === 423 && error.response?.data?.errors?.code?.[0] === 'pin_required'
      && token && error.config?.headers?.Authorization === `Bearer ${token}` && !useLockStore.getState().locked) {
      const owner = useAuthStore.getState().user?.id;
      if (owner !== undefined) void useLockStore.getState().hydrate(owner);
    }
    return Promise.reject(error);
  },
);

export function getApiErrorMessage(error: unknown): string {
  if (isAxiosError(error)) return error.response?.data?.message ?? 'Tidak dapat terhubung ke server. Coba lagi.';
  return error instanceof Error ? error.message : 'Terjadi kesalahan. Coba lagi.';
}
