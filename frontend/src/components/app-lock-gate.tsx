import { useEffect, useState, type PropsWithChildren } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ActivityIndicator, AppState, BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AuthBrand } from '@/components/auth-ui';
import { AppButton, Icon } from '@/components/ui-kit';
import { type Palette } from '@/constants/design';
import { usePalette, useThemedStyles } from '@/hooks/use-app-theme';
import { api } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';
import { useLockStore } from '@/stores/lock-store';
import { PIN_LENGTH } from '@/utils/device-lock';

export function AppLockGate({ children }: PropsWithChildren) {
  const owner = useAuthStore((state) => state.token ? state.user?.id : undefined);
  const security = useLockStore();
  const palette = usePalette();
  const queryClient = useQueryClient();
  const [privateScreen, setPrivateScreen] = useState(AppState.currentState !== null && AppState.currentState !== 'active');

  useEffect(() => {
    if (owner !== undefined) void useLockStore.getState().hydrate(owner);
  }, [owner]);

  useEffect(() => {
    if (security.owner === owner && security.ready && security.configured && !security.locked && !security.error) {
      void queryClient.invalidateQueries();
    }
  }, [owner, security.owner, security.ready, security.configured, security.locked, security.error, queryClient]);

  useEffect(() => {
    if (Platform.OS === 'web') {
      const visibility = () => {
        const hidden = document.visibilityState === 'hidden';
        if (useAuthStore.getState().token) {
          if (hidden) useLockStore.getState().suspend();
          else useLockStore.getState().resume();
        }
        setPrivateScreen(hidden);
      };
      document.addEventListener('visibilitychange', visibility);
      return () => document.removeEventListener('visibilitychange', visibility);
    }
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background' && useAuthStore.getState().token) useLockStore.getState().suspend();
      if (state === 'active') { useLockStore.getState().resume(); void useLockStore.getState().refreshBiometric(); }
      setPrivateScreen(state !== 'active');
    });
    return () => subscription.remove();
  }, []);

  if (owner === undefined) return children;
  const loading = !security.ready || security.owner !== owner;
  const hidden = loading || !!security.error || !security.configured || security.locked;
  return <View style={styles.fill}>
    <View style={[styles.fill, hidden && styles.hidden]} pointerEvents={hidden ? 'none' : 'auto'} accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}>{children}</View>
    {hidden ? <View style={[StyleSheet.absoluteFill, { backgroundColor: palette.background }]}>{loading ? <View style={styles.loading}><ActivityIndicator color={palette.primary} /></View> : <PinScreen key={`${owner}:${security.epoch}:${security.configured}`} />}</View> : null}
    {privateScreen ? <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, styles.cover, { backgroundColor: palette.background }]}><Icon name="lock" color={palette.primary} size={32} /><Text style={{ color: palette.ink, fontWeight: '700', fontSize: 20 }}>NARA</Text></View> : null}
  </View>;
}

function PinScreen() {
  const themed = useThemedStyles(createStyles);
  const palette = usePalette();
  const security = useLockStore();
  const user = useAuthStore((state) => state.user);
  const [phase, setPhase] = useState<'verify' | 'create' | 'confirm'>(security.configured ? 'verify' : 'create');
  const [pin, setPin] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [oldPin, setOldPin] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [forgot, setForgot] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [now, setNow] = useState(Date.now);
  const seconds = phase === 'verify' ? Math.max(0, Math.ceil((security.blockedUntil - now) / 1000)) : 0;

  useEffect(() => {
    if (security.blockedUntil <= Date.now()) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [security.blockedUntil]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (security.changing) useLockStore.getState().cancelChange();
      return true;
    });
    return () => subscription.remove();
  }, [security.changing]);

  async function submit(value: string) {
    if (busy) return;
    setError('');
    if (phase === 'create') { setFirstPin(value); setPin(''); setPhase('confirm'); return; }
    if (phase === 'confirm' && value !== firstPin) { setPin(''); setError('PIN belum sama. Masukkan ulang PIN yang baru kamu buat.'); return; }
    setBusy(true);
    try {
      if (phase === 'confirm') {
        if (resetting) await security.resetPin(value);
        else await security.configurePin(value, oldPin);
      }
      else {
        const accepted = await security.unlockPin(value);
        if (!accepted) setError('PIN salah. Silakan coba lagi.');
        else if (security.changing) { setOldPin(value); setPhase('create'); }
      }
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'PIN belum dapat diperiksa. Coba lagi.'); }
    finally { setPin(''); setBusy(false); setNow(Date.now()); }
  }

  function digit(value: string) {
    if (busy || seconds > 0 || security.error || pin.length >= PIN_LENGTH) return;
    const next = pin + value;
    setPin(next);
    if (next.length === PIN_LENGTH) void submit(next);
  }

  async function biometrics() {
    if (busy) return;
    setBusy(true); setError(''); setPin('');
    try { await security.unlockBiometric(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Gunakan PIN untuk membuka aplikasi.'); }
    finally { setBusy(false); }
  }

  async function loginAgain() {
    setBusy(true); setError('');
    try {
      try { await api.post('/logout', undefined, { timeout: 5000 }); } catch { /* Local credentials are cleared even when offline. */ }
      await useAuthStore.getState().clearSession();
    } catch { setError('Sesi belum dapat dihapus dari HP. Silakan coba lagi.'); }
    finally { setBusy(false); }
  }

  const title = security.error ? 'PIN akun belum dapat diperiksa' : phase === 'confirm' ? 'Ulangi PIN kamu' : phase === 'create' ? security.changing || resetting ? 'Buat PIN akun baru' : 'Buat PIN akun NARA' : security.changing ? 'Masukkan PIN lama' : `Halo, ${user?.name.split(' ')[0] ?? 'kamu'}`;
  const description = security.error ? 'Periksa koneksi internet lalu coba lagi. PIN yang sudah dihubungkan tetap tersimpan di akunmu.' : phase === 'confirm' ? 'Masukkan 6 digit yang sama untuk memastikan.' : phase === 'create' ? 'PIN ini melekat ke akunmu. Setelah instal ulang atau pindah HP, gunakan PIN yang sama.' : security.changing ? 'Verifikasi PIN akun sebelum menggantinya.' : security.needsMigration ? 'Masukkan PIN lama di HP ini untuk menghubungkannya ke akun NARA.' : 'Masukkan PIN akunmu. Gunakan PIN yang sama seperti sebelumnya.';

  return <SafeAreaView style={themed.safe}>
    <ScrollView showsVerticalScrollIndicator={false} showsHorizontalScrollIndicator={false} contentContainerStyle={themed.scroll} bounces={false}>
      <View style={themed.content}>
        <AuthBrand />
        <View style={themed.heading}><Text style={themed.eyebrow}>KEAMANAN AKUN</Text><Text accessibilityRole="header" style={themed.title}>{title}</Text><Text style={themed.description}>{description}</Text></View>
        {security.error ? <View style={themed.recovery}><Text accessibilityRole="alert" style={themed.error}>{security.error}</Text><AppButton label="Coba lagi" disabled={busy} onPress={() => { if (user) void security.hydrate(user.id); }} /></View> : <>
          <View accessibilityLabel={`${pin.length} dari 6 digit PIN terisi`} style={themed.dots}>{Array.from({ length: PIN_LENGTH }, (_, index) => <View key={index} style={[themed.dot, index < pin.length && themed.filled]} />)}</View>
          <View style={themed.message}>{busy ? <ActivityIndicator color={palette.primary} /> : <Text accessibilityRole={seconds || error ? 'alert' : undefined} accessibilityLiveRegion="polite" style={seconds || error ? themed.error : themed.hint}>{seconds ? `Coba lagi dalam ${seconds} detik.` : error || (phase === 'create' ? 'Jangan bagikan PIN kamu kepada siapa pun.' : ' ')}</Text>}</View>
          <View style={themed.keypad}>{['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'delete'].map((value) => {
            const bio = value === 'bio';
            const canBio = bio && phase === 'verify' && !security.changing && security.biometric && security.biometricAvailable;
            if (bio && !canBio) return <View key={value} style={themed.key} />;
            return <Pressable key={value} accessibilityRole="button" accessibilityLabel={bio ? 'Buka dengan biometrik' : value === 'delete' ? 'Hapus digit terakhir' : `Angka ${value}`} disabled={busy || (!bio && seconds > 0)} onPress={() => { if (bio) void biometrics(); else if (value === 'delete') setPin((current) => current.slice(0, -1)); else digit(value); }} style={({ pressed }) => [themed.key, pressed && themed.keyPressed, busy && themed.disabled]}>{bio ? <Icon name="fingerprint" size={27} color={palette.primary} /> : value === 'delete' ? <Icon name="x" size={22} color={palette.inkMuted} /> : <Text style={themed.number}>{value}</Text>}</Pressable>;
          })}</View>
          {phase === 'confirm' ? <AppButton label="Buat ulang PIN" variant="ghost" disabled={busy} onPress={() => { setPhase('create'); setFirstPin(''); setPin(''); setError(''); }} /> : null}
          {phase === 'verify' && security.biometric && !security.changing ? <Text style={themed.hint}>{security.biometricAvailable ? 'Sentuh tombol biometrik untuk memakai sensor HP.' : 'Biometrik belum tersedia. Gunakan PIN kamu.'}</Text> : null}
        </>}
        {security.changing ? <AppButton label="Batalkan perubahan PIN" variant="ghost" disabled={busy} onPress={security.cancelChange} /> : <AppButton label={security.configured || security.error ? 'Lupa PIN / login ulang' : 'Gunakan akun lain'} variant="ghost" disabled={busy} onPress={() => setForgot((value) => !value)} />}
        {forgot ? <View style={themed.recovery}>
          <Text style={themed.description}>{security.resetAvailable ? 'Kamu baru saja login. Jika lupa PIN, kamu bisa membuat PIN akun baru. Perangkat lain akan diminta login kembali.' : 'Untuk mengganti PIN yang lupa, keluar lalu login kembali dengan email dan password atau Google. Setelah itu, pilih Lupa PIN lalu Buat PIN baru. Data akunmu tetap tersimpan.'}</Text>
          {security.resetAvailable ? <AppButton label="Buat PIN baru" variant="secondary" disabled={busy} onPress={() => { setResetting(true); setPhase('create'); setFirstPin(''); setPin(''); setError(''); setForgot(false); }} /> : null}
          <AppButton label={busy ? 'Menghapus sesi…' : 'Keluar dan login ulang'} variant="secondary" disabled={busy} onPress={() => void loginAgain()} />
          <AppButton label="Batal" variant="ghost" disabled={busy} onPress={() => setForgot(false)} />
        </View> : null}
      </View>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({ fill: { flex: 1 }, hidden: { opacity: 0 }, loading: { flex: 1, alignItems: 'center', justifyContent: 'center' }, cover: { alignItems: 'center', justifyContent: 'center', gap: 14 } });
const createStyles = (palette: Palette) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.background },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 28, paddingVertical: 24 },
  content: { width: '100%', maxWidth: 360, alignSelf: 'center' },
  heading: { gap: 9, marginTop: 32, marginBottom: 28 },
  eyebrow: { color: palette.inkMuted, fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  title: { color: palette.ink, fontSize: 29, lineHeight: 35, fontWeight: '800', letterSpacing: -0.8 },
  description: { color: palette.inkMuted, fontSize: 14, lineHeight: 21 },
  dots: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18, height: 38 },
  dot: { width: 13, height: 13, borderRadius: 7, backgroundColor: palette.surfaceMuted, borderWidth: 1.5, borderColor: palette.border },
  filled: { backgroundColor: palette.primary, borderColor: palette.primary },
  message: { minHeight: 58, justifyContent: 'center', paddingVertical: 12 },
  error: { color: palette.expense, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  hint: { color: palette.inkMuted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  keypad: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 15 },
  key: { width: '33.333%', height: 66, justifyContent: 'center', alignItems: 'center', borderRadius: 24 },
  keyPressed: { backgroundColor: palette.primarySoft },
  number: { color: palette.ink, fontSize: 28, fontWeight: '500' },
  disabled: { opacity: 0.5 },
  recovery: { gap: 12, paddingVertical: 16 },
});
