import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { api } from '@/services/api';
import type { ApiResponse, AuthData } from '@/types/api';

const GOOGLE_SECRET_KEY = 'google_login_secret';

type GoogleStart = { authorization_url: string; redirect_uri: string; secret: string };

export async function exchangeGoogleLogin(secret: string): Promise<AuthData> {
  const { data } = await api.post<ApiResponse<AuthData>>('/auth/google/exchange', { secret });
  return data.data;
}

export async function loginWithGoogle(): Promise<AuthData | null> {
  if (Platform.OS !== 'web' && Constants.appOwnership === 'expo') {
    throw new Error('Login Google memerlukan development build atau APK. Gunakan login email saat membuka Expo Go.');
  }

  const { data } = await api.post<ApiResponse<GoogleStart>>('/auth/google/start', {
    platform: Platform.OS === 'web' ? 'web' : 'mobile',
  });
  const flow = data.data;

  if (Platform.OS === 'web') {
    if (flow.redirect_uri !== `${window.location.origin}/google-callback`) {
      throw new Error('Alamat kembali Google belum sesuai dengan alamat web aplikasi ini.');
    }
    window.sessionStorage.setItem(GOOGLE_SECRET_KEY, flow.secret);
    window.location.assign(flow.authorization_url);
    return null;
  }

  const result = await WebBrowser.openAuthSessionAsync(flow.authorization_url, flow.redirect_uri);
  if (result.type !== 'success') return null;
  return exchangeGoogleLogin(flow.secret);
}

export async function completeGoogleWebLogin(): Promise<AuthData> {
  const secret = window.sessionStorage.getItem(GOOGLE_SECRET_KEY);
  window.sessionStorage.removeItem(GOOGLE_SECRET_KEY);
  if (!secret) throw new Error('Sesi Google tidak ditemukan. Silakan mulai login lagi.');
  return exchangeGoogleLogin(secret);
}
