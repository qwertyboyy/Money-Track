import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export async function readPreference(key: string): Promise<string | null> {
  if (Platform.OS === 'web') return globalThis.localStorage?.getItem(key) ?? null;
  return SecureStore.getItemAsync(key);
}

export async function writePreference(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') { globalThis.localStorage?.setItem(key, value); return; }
  await SecureStore.setItemAsync(key, value);
}
