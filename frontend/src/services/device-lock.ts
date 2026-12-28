import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { DeviceLock } from '@/utils/device-lock';
import { AccountLock, type AccountPinStatus } from '@/utils/account-lock';
import { api, getApiErrorMessage } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';
import type { ApiResponse } from '@/types/api';

const key = (owner: number) => `nara_device_lock_${owner}`;
const options: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

// Native module hanya ada jika dev client/APK di-build ulang setelah expo-local-authentication ditambahkan.
// Di Expo Go atau build lama, mengimpornya langsung memicu error fatal, jadi cek dulu.
const nativeBiometricsInstalled = () => requireOptionalNativeModule('ExpoLocalAuthentication') !== null;

export async function biometricAvailable(): Promise<boolean> {
  if (Platform.OS === 'web' || !nativeBiometricsInstalled()) return false;
  try {
    const local = await import('expo-local-authentication');
    return await local.hasHardwareAsync() && await local.isEnrolledAsync()
      && await local.getEnrolledLevelAsync() === local.SecurityLevel.BIOMETRIC_STRONG;
  } catch { return false; }
}

async function authenticate(): Promise<boolean> {
  if (!await biometricAvailable()) throw new Error('Biometrik belum tersedia. Daftarkan sidik jari atau biometrik yang aman di pengaturan HP.');
  const local = await import('expo-local-authentication');
  const result = await local.authenticateAsync({
    promptMessage: 'Buka NARA',
    promptSubtitle: 'Verifikasi dengan biometrik HP kamu',
    cancelLabel: 'Gunakan PIN',
    fallbackLabel: '',
    disableDeviceFallback: true,
    biometricsSecurityLevel: 'strong',
  });
  if (result.success) return true;
  if (['user_cancel', 'app_cancel', 'system_cancel', 'user_fallback'].includes(result.error)) return false;
  throw new Error('Biometrik belum berhasil. Silakan gunakan PIN.');
}

const cryptoReady = () => {
  if (requireOptionalNativeModule('ExpoCrypto') === null) throw new Error('Modul keamanan PIN belum tersedia pada versi aplikasi ini. Pasang pembaruan APK NARA, lalu buka kembali aplikasi.');
};

export function deviceLock(owner: number): AccountLock {
  const token = useAuthStore.getState().token;
  const read = () => Platform.OS === 'web' ? Promise.resolve(null) : SecureStore.getItemAsync(key(owner), options);
  const write = (value: string) => Platform.OS === 'web' ? Promise.resolve() : SecureStore.setItemAsync(key(owner), value, options);
  const legacy = new DeviceLock({
    read,
    write,
    random: async () => {
      cryptoReady();
      const crypto = await import('expo-crypto');
      return Array.from(await crypto.getRandomBytesAsync(32), (byte) => byte.toString(16).padStart(2, '0')).join('');
    },
    digest: async (value) => {
      cryptoReady();
      const crypto = await import('expo-crypto');
      return crypto.digestStringAsync(crypto.CryptoDigestAlgorithm.SHA256, value);
    },
    authenticate,
    now: Date.now,
  });

  async function request(method: 'get' | 'put' | 'post', path = '', data?: { pin: string; current_pin?: string }): Promise<AccountPinStatus> {
    const current = useAuthStore.getState();
    if (!token || current.token !== token || current.user?.id !== owner) throw new Error('Sesi akun berubah. Silakan login kembali.');
    try {
      const response = await api.request<ApiResponse<AccountPinStatus>>({
        method, url: `/account/pin${path}`, data, timeout: 15000,
        headers: { Authorization: `Bearer ${token}` },
        validateStatus: (status) => status === 200 || status === 422 || status === 429,
      });
      if (useAuthStore.getState().token !== token) throw new Error('Sesi akun berubah. Silakan login kembali.');
      const result = response.data.data;
      if (!result || typeof result.configured !== 'boolean' || typeof result.verified !== 'boolean'
        || !Number.isSafeInteger(result.version) || result.version < 0
        || !Number.isSafeInteger(result.retry_after) || result.retry_after < 0
        || typeof result.reset_available !== 'boolean'
        || (result.accepted !== null && typeof result.accepted !== 'boolean')) {
        throw new Error(response.data.message ?? 'Status PIN akun belum dapat diperiksa. Coba lagi.');
      }
      return result;
    } catch (error) { throw new Error(getApiErrorMessage(error)); }
  }

  return new AccountLock({
    read, write, legacy, authenticate, now: Date.now,
    account: {
      status: () => request('get'),
      verify: (pin) => request('post', '/verify', { pin }),
      configure: (pin, current_pin) => request('put', '', { pin, current_pin }),
      reset: (pin) => request('post', '/reset', { pin }),
    },
  });
}

export async function removeDeviceLock(owner: number): Promise<void> {
  if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(key(owner), options);
}
