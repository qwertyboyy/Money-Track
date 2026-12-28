import { useThemedStyles } from '@/hooks/use-app-theme';
import { radius, shadows, type Palette } from '@/constants/design';
import { useMutation } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { AuthBrand, AuthButton, AuthField, AuthPage, GoogleAuthButton, useAuthStyles } from '@/components/auth-ui';

import { useGoogleAuth } from '@/hooks/use-google-auth';
import { api, getApiErrorMessage } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';
import type { ApiResponse, AuthData } from '@/types/api';

export default function LoginScreen() {
  const styles = useThemedStyles(createStyles);
  const authStyles = useAuthStyles();

  const { googleError } = useLocalSearchParams<{ googleError?: string }>();
  const { height } = useWindowDimensions();
  const [identity, setIdentity] = useState('');
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState('');
  const setSession = useAuthStore((state) => state.setSession);
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identity.trim());
  const phoneValid = /^\+?[0-9]{8,15}$/.test(identity.replace(/[\s()-]/g, ''));
  const mutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post<ApiResponse<AuthData>>('/login', { email: identity.trim(), password, device_name: 'Expo Mobile' });
      return data.data;
    },
    onSuccess: async (data) => { await setSession(data.token, data.user); router.replace('/(tabs)'); },
  });
  const google = useGoogleAuth();
  const isBusy = mutation.isPending || google.isPending;
  const valid = (emailValid || phoneValid) && password.length > 0;
  function submit() {
    if (!valid || isBusy) return;
    Keyboard.dismiss(); setNotice(''); google.reset();
    router.setParams({ googleError: undefined });
    if (phoneValid && !emailValid) { setNotice('Login dengan nomor HP belum tersedia. Gunakan email yang terdaftar untuk masuk.'); return; }
    mutation.mutate();
  }
  function startGoogle() {
    if (isBusy) return;
    Keyboard.dismiss();
    setNotice('');
    mutation.reset();
    router.setParams({ googleError: undefined });
    google.mutate();
  }
  return <AuthPage>
    <AuthBrand />
    <View style={authStyles.heading}><Text accessibilityRole="header" style={authStyles.title}>Hari yang lebih tertata.</Text><Text style={authStyles.subtitle}>Catat uang, atur tugas, dan ingat yang penting bersama NARA.</Text></View>
    <Image source={require('../../../assets/images/nara-assistant.png')} contentFit="contain" accessibilityLabel="Asisten NARA membantu mencatat keuangan, mengelola tugas, dan mengingatkan jadwal." style={[styles.hero, { height: Math.min(196, Math.max(144, height * 0.22)) }]} />
    <View style={styles.card}>
      <View style={authStyles.form}>
        <AuthField label="Email atau Nomor HP" icon={{ ios: 'envelope', android: 'mail_outline', web: 'mail' }} value={identity} onChangeText={(value) => { setIdentity(value); setNotice(''); mutation.reset(); }} placeholder="nama@email.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="username" editable={!isBusy} />
        <AuthField label="Password" icon={{ ios: 'lock', android: 'lock_outline', web: 'lock' }} value={password} onChangeText={(value) => { setPassword(value); mutation.reset(); }} placeholder="Masukkan password" password autoCapitalize="none" autoCorrect={false} autoComplete="current-password" editable={!isBusy} returnKeyType="go" onSubmitEditing={submit} />
      </View>
      <Pressable accessibilityRole="link" disabled={isBusy} onPress={() => router.push('/(auth)/forgot-password')} style={styles.forgot}><Text style={authStyles.link}>Lupa password?</Text></Pressable>
      {mutation.isError ? <Text accessibilityRole="alert" style={styles.error}>{getApiErrorMessage(mutation.error)}</Text> : null}
      {googleError ? <Text accessibilityRole="alert" style={styles.error}>{googleError}</Text> : null}
      <AuthButton label="Login" loading={mutation.isPending} disabled={!valid || google.isPending} onPress={submit} />
      <View style={styles.divider}><View style={styles.line} /><Text style={styles.dividerText}>atau lanjut dengan</Text><View style={styles.line} /></View>
      <GoogleAuthButton loading={google.isPending} disabled={mutation.isPending} onPress={startGoogle} />
      {google.errorMessage ? <Text accessibilityRole="alert" style={[styles.error, styles.notice]}>{google.errorMessage}</Text> : null}
      {notice ? <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[authStyles.notice, styles.notice]}>{notice}</Text> : null}
    </View>
    <View style={styles.footer}><Text style={styles.footerText}>Belum punya akun?</Text><Pressable accessibilityRole="link" disabled={isBusy} onPress={() => router.push('/(auth)/register')} style={authStyles.linkButton}><Text style={authStyles.link}>Daftar sekarang</Text></Pressable></View>
  </AuthPage>;
}
const createStyles = (palette: Palette) => StyleSheet.create({
  hero: { width: '100%', marginVertical: 10 },
  card: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: radius.xl, padding: 20, ...shadows.softCard },
  forgot: { minHeight: 38, alignSelf: 'flex-end', justifyContent: 'center', marginTop: 2, marginBottom: 6 },
  error: { color: palette.expense, fontSize: 13, lineHeight: 18, fontWeight: '600', marginBottom: 10 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 14 },
  line: { flex: 1, height: 1, backgroundColor: palette.border }, dividerText: { fontSize: 12, fontWeight: '500', color: palette.inkMuted },
  notice: { marginTop: 12 },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 5, marginTop: 14 },
  footerText: { fontSize: 13, fontWeight: '500', color: palette.inkMuted },
});

