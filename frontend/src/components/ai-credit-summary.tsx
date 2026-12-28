import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/ui-kit';
import { useThemedStyles, usePalette } from '@/hooks/use-app-theme';
import { useAiCredits } from '@/hooks/use-ai-credits';
import type { Palette } from '@/constants/design';

export function AiCreditSummary() {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();
  const credits = useAiCredits();
  return <Pressable accessibilityRole="button" accessibilityLabel="Lihat kredit AI dan paket NARA" onPress={() => router.push('/settings/plan')} style={styles.row}>
    <View style={styles.grow}><Text style={styles.title}>{credits.data ? credits.data.unlimited ? 'NARA Pro · AI tanpa batas' : credits.data.access_required ? 'Buka akses NARA AI' : `${credits.data.remaining} kredit AI tersisa` : credits.isError ? 'Kredit belum dapat dimuat' : 'Memuat kredit AI…'}</Text>
    <Text style={styles.caption}>{credits.data?.unlimited ? 'Chat dan foto struk' : credits.data?.purchase_required ? 'Chat dan pembacaan struk tersedia melalui paket berbayar' : credits.data ? `${credits.data.weekly_limit} kredit gratis per minggu · Chat dan foto struk` : 'Chat dan foto struk'}</Text></View>
    <Icon name="chevron-right" size={18} color={palette.primary} />
  </Pressable>;
}
const createStyles = (p: Palette) => StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 18, backgroundColor: p.primarySoft, padding: 14 }, grow: { flex: 1 }, title: { color: p.primary, fontWeight: '700', fontSize: 13 }, caption: { color: p.inkMuted, fontSize: 11, lineHeight: 17, marginTop: 3 } });
