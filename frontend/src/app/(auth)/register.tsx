import { useThemedStyles } from '@/hooks/use-app-theme';
import { radius, shadows, type Palette } from '@/constants/design';
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthBrand, AuthButton, AuthField, AuthPage, GoogleAuthButton, useAuthStyles } from '@/components/auth-ui';
import { useGoogleAuth } from '@/hooks/use-google-auth';
import { api, getApiErrorMessage } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';
import type { ApiResponse, AuthData } from '@/types/api';

export default function RegisterScreen() {
  const authStyles = useAuthStyles();
  const styles = useThemedStyles(createStyles);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const setSession = useAuthStore((state) => state.setSession);
  const mutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<ApiResponse<AuthData>>('/register', { name: name.trim(), email: email.trim(), password, password_confirmation: password, device_name: 'Expo Mobile' });
      return data.data;
    },
    onSuccess: async (data) => { await setSession(data.token, data.user); router.replace('/(tabs)'); },
  });
  const google = useGoogleAuth();
  const isBusy = mutation.isPending || google.isPending;
  const valid = name.trim().length > 0 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && password.length >= 8;
  return <AuthPage><AuthBrand /><View style={[authStyles.heading, { marginBottom: 18 }]}><Text accessibilityRole="header" style={authStyles.title}>Mulai bersama NARA</Text><Text style={authStyles.subtitle}>Buat akun untuk hari yang lebih tertata.</Text></View><View style={[authStyles.form, styles.card]}>
    <AuthField label="Nama" icon={{ ios: 'person', android: 'person_outline', web: 'person' }} value={name} onChangeText={setName} placeholder="Nama kamu" autoComplete="name" autoCapitalize="words" editable={!isBusy} />
    <AuthField label="Email" icon={{ ios: 'envelope', android: 'mail_outline', web: 'mail' }} value={email} onChangeText={setEmail} placeholder="nama@email.com" autoComplete="email" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" editable={!isBusy} />
    <AuthField label="Password" icon={{ ios: 'lock', android: 'lock_outline', web: 'lock' }} value={password} onChangeText={setPassword} placeholder="Minimal 8 karakter" autoComplete="new-password" autoCapitalize="none" autoCorrect={false} password editable={!isBusy} />
    {mutation.isError ? <Text accessibilityRole="alert" style={authStyles.error}>{getApiErrorMessage(mutation.error)}</Text> : null}
    <AuthButton label="Daftar sekarang" disabled={!valid || google.isPending} loading={mutation.isPending} onPress={() => { if (valid && !isBusy) { Keyboard.dismiss(); google.reset(); mutation.mutate(); } }} />
    <GoogleAuthButton label="Daftar dengan Google" loading={google.isPending} disabled={mutation.isPending} onPress={() => {
      if (isBusy) return;
      Keyboard.dismiss();
      mutation.reset();
      google.mutate();
    }} />
    {google.errorMessage ? <Text accessibilityRole="alert" style={authStyles.error}>{google.errorMessage}</Text> : null}
  </View>
  <Pressable accessibilityRole="link" disabled={isBusy} onPress={() => router.replace('/(auth)/login')} style={[authStyles.linkButton, { marginTop: 10 }]}><Text style={authStyles.link}>Sudah punya akun? Login</Text></Pressable>
  </AuthPage>;
}

const createStyles = (palette: Palette) => StyleSheet.create({
  card: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: radius.xl, padding: 20, ...shadows.softCard },
});
