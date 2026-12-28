import { isAxiosError } from 'axios';
import { router } from 'expo-router';
import { useRef, useState, type PropsWithChildren } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon, PageHeader, Screen } from '@/components/ui-kit';
import { radius, type Palette } from '@/constants/design';
import { usePalette, useThemedStyles } from '@/hooks/use-app-theme';
import { getApiErrorMessage } from '@/services/api';

export type SettingsNotice = { text: string; error?: boolean };

export function useSettingsAction() {
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<SettingsNotice | null>(null);
  const running = useRef(false);
  async function run(name: string, operation: () => Promise<void>) {
    if (running.current) return;
    running.current = true; setBusy(name); setNotice(null);
    try { await operation(); } catch (error) {
      const text = isAxiosError(error) ? error.response?.data?.errors?.photo?.[0] ?? getApiErrorMessage(error)
        : error instanceof Error ? error.message : 'Perubahan belum dapat disimpan. Coba lagi.';
      setNotice({ text, error: true });
    } finally { running.current = false; setBusy(null); }
  }
  return { busy, notice, setNotice, run };
}

export function SettingsPage({ title, children, notice }: PropsWithChildren<{ title: string; notice?: SettingsNotice | null }>) {
  const styles = useThemedStyles(createSettingsStyles);
  const palette = usePalette();
  return <Screen>
    <Pressable accessibilityRole="button" accessibilityLabel="Kembali ke pengaturan" onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/settings')} style={styles.back}><Icon name="chevron-left" color={palette.ink} /><Text style={styles.label}>Pengaturan</Text></Pressable>
    <PageHeader title={title} />
    {notice ? <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.notice, notice.error && styles.errorNotice]}><Text style={[styles.noticeText, notice.error && styles.errorText]}>{notice.text}</Text></View> : null}
    {children}
  </Screen>;
}

export const createSettingsStyles = (palette: Palette) => StyleSheet.create({
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 4 },
  grow: { flex: 1, minWidth: 0 }, name: { color: palette.ink, fontSize: 18, fontWeight: '800', letterSpacing: -0.3, marginBottom: 2 },
  description: { color: palette.inkMuted, fontSize: 13, lineHeight: 19, fontWeight: '500' }, label: { color: palette.ink, fontSize: 14, fontWeight: '700' },
  link: { color: palette.primary, fontSize: 13, fontWeight: '700' }, textButton: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  camera: { position: 'absolute', right: -2, bottom: 0, width: 26, height: 26, borderRadius: 13, backgroundColor: palette.primary, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: palette.surface },
  symbol: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: palette.primarySoft, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: radius.lg, backgroundColor: palette.primarySoft },
  noticeText: { flex: 1, color: palette.primary, fontSize: 13, lineHeight: 19, fontWeight: '600' }, errorNotice: { backgroundColor: palette.expenseSoft }, errorText: { color: palette.expense, fontSize: 13, lineHeight: 19, fontWeight: '600' },
  inlineConfirm: { gap: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: palette.border },
});
