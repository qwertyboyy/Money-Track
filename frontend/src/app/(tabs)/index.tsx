import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AmountVisibilityButton, PrivateAmount } from '@/components/private-amount';
import { Card, ErrorState, Icon, type LucideIconName, LoadingState, Screen, SectionTitle } from '@/components/ui-kit';
import { UserAvatar } from '@/components/user-avatar';
import { radius, shadows, typography, type Palette } from '@/constants/design';
import { usePalette, useThemedStyles } from '@/hooks/use-app-theme';
import { useFinancialSummary } from '@/hooks/use-api-data';
import { useAuthStore } from '@/stores/auth-store';
import { DailyAgenda } from '@/components/daily-agenda';

export default function HomeScreen() {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();
  const user = useAuthStore((state) => state.user);
  const summary = useFinancialSummary();
  const date = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

  return <Screen>
    <View style={styles.masthead}>
      <View style={styles.grow}>
        <View style={styles.brandRow}>
          <View style={styles.badgePill}><Icon name="shield-check" color={palette.primary} size={13} /><Text style={styles.wordmark}>NARA<Text style={styles.wordmarkDot}>.</Text></Text></View>
          <Text style={styles.date}>{date}</Text>
        </View>
        <Text style={styles.greeting}>Halo, {user?.name?.trim().split(/\s+/)[0] ?? 'Kamu'}.</Text>
        <Text style={styles.introText}>Catat uang dan lihat tugas hari ini.</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Buka profil dan pengaturan" onPress={() => router.push('/(tabs)/settings')} style={styles.avatarButton}><UserAvatar user={user} size={44} /></Pressable>
    </View>

    <SectionTitle action={<View style={styles.statChip}><Text style={styles.month}>{new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date())}</Text></View>}>Catatan uang</SectionTitle>
    {summary.isLoading ? <LoadingState /> : summary.isError ? <ErrorState onRetry={() => summary.refetch()} /> : <Card style={styles.financeCard}>
      <View style={styles.balanceRow}><View style={styles.grow}><Text style={styles.taskMeta}>Sisa uang saya</Text><PrivateAmount value={summary.data?.cash_balance} style={styles.balance} /></View><AmountVisibilityButton /></View>
      <View style={styles.metricsGrid}>
        <View style={styles.metricBox}><View style={styles.metricHeader}><View style={[styles.moneyIcon, { backgroundColor: palette.incomeSoft }]}><Icon name="arrow-down-left" color={palette.income} size={16} /></View><Text style={styles.moneyLabel}>Uang masuk</Text></View><PrivateAmount value={summary.data?.income} style={[styles.moneyValue, { color: palette.income }]} /></View>
        <View style={styles.metricBox}><View style={styles.metricHeader}><View style={[styles.moneyIcon, { backgroundColor: palette.expenseSoft }]}><Icon name="arrow-up-right" color={palette.expense} size={16} /></View><Text style={styles.moneyLabel}>Uang keluar</Text></View><PrivateAmount value={summary.data?.expense} style={styles.moneyValue} /></View>
      </View>
      <Pressable accessibilityRole="button" onPress={() => router.push('/(tabs)/finance')} style={styles.linkButton}><Text style={styles.link}>Lihat catatan uang dan saldo awal</Text></Pressable>
    </Card>}

    <SectionTitle>Mau mencatat apa?</SectionTitle>
    <View style={styles.quickStrip}>
      <QuickAction label="Uang keluar" icon="minus" onPress={() => router.push({ pathname: '/transaction-form', params: { type: 'expense' } })} expense />
      <QuickAction label="Uang masuk" icon="plus" onPress={() => router.push({ pathname: '/transaction-form', params: { type: 'income' } })} />
      <QuickAction label="Tagihan" icon="bell" onPress={() => router.push({ pathname: '/(tabs)/finance', params: { tab: 'bills' } })} />
    </View>

    <View style={styles.agendaHead}><View style={styles.grow}><Text style={styles.eyebrow}>JANGAN TERLEWAT</Text><Text style={styles.agendaTitle}>Tugas dan pembayaran</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Tambah tugas" onPress={() => router.push('/task-form')} style={styles.add}><Icon name="plus" color={palette.onPrimary} size={18} /></Pressable></View>
    <DailyAgenda />

    <Pressable accessibilityRole="button" onPress={() => router.push('/(tabs)/ai')} style={({ pressed }) => [styles.aiShortcut, pressed && { opacity: 0.82 }]}>
      <View style={styles.aiMark}><Icon name="message-square" color={palette.primary} size={20} /></View><View style={styles.grow}><Text style={styles.aiTitle}>Ceritakan saja ke NARA.</Text><Text style={styles.taskMeta}>“Catat makan siang 25 ribu.”</Text></View><View style={styles.aiArrow}><Icon name="arrow-right" color={palette.onPrimary} size={16} /></View>
    </Pressable>
  </Screen>;
}

function QuickAction({ label, icon, onPress, expense = false }: { label: string; icon: LucideIconName; onPress: () => void; expense?: boolean }) {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.quickAction, pressed && { opacity: 0.78 }]}><View style={[styles.quickIcon, expense && { backgroundColor: palette.primarySoft }]}><Icon name={icon} color={expense ? palette.primary : palette.ink} size={20} /></View><Text numberOfLines={1} style={styles.quickLabel}>{label}</Text></Pressable>;
}

const createStyles = (palette: Palette) => StyleSheet.create({
  masthead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, paddingTop: 4 }, grow: { flex: 1, minWidth: 0 },
  brandRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  badgePill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: palette.strongSurface, paddingHorizontal: 11, paddingVertical: 5, borderRadius: radius.pill },
  wordmark: { color: '#FFFFFF', fontSize: 11, fontWeight: '800', letterSpacing: 1.2 }, wordmarkDot: { color: palette.primary, fontSize: 13 }, date: { color: palette.inkMuted, fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
  avatarButton: { borderRadius: radius.pill, borderWidth: 2, borderColor: palette.surface, ...shadows.softCard },
  greeting: { color: palette.ink, ...typography.display }, introText: { color: palette.inkMuted, fontSize: 14, lineHeight: 20, fontWeight: '500', marginTop: 4 },
  statChip: { backgroundColor: palette.border, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.sm },
  agendaHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginTop: 4 }, eyebrow: { color: palette.inkMuted, ...typography.eyebrow, marginBottom: 3 }, eyebrowMuted: { color: palette.inkMuted, ...typography.eyebrow }, agendaTitle: { color: palette.ink, fontSize: 18, fontWeight: '800', letterSpacing: -0.3 }, add: { width: 40, height: 40, backgroundColor: palette.primary, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', ...shadows.btn },
  agendaCard: { paddingVertical: 8 }, taskRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62, paddingVertical: 10 }, taskTitle: { color: palette.ink, fontSize: 15, lineHeight: 20, fontWeight: '700' }, taskMeta: { color: palette.inkMuted, fontSize: 12, lineHeight: 17, fontWeight: '500' }, divider: { borderTopWidth: 1, borderTopColor: palette.border }, agendaFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: palette.border, paddingTop: 8, gap: 8 }, linkButton: { minHeight: 38, justifyContent: 'center' }, link: { color: palette.primary, fontSize: 13, fontWeight: '700' },
  financeCard: { gap: 14 }, month: { color: palette.ink, fontSize: 12, fontWeight: '700', textTransform: 'capitalize' }, balanceRow: { flexDirection: 'row', alignItems: 'center', paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: palette.border }, balance: { color: palette.ink, fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.7, marginTop: 4, fontVariant: ['tabular-nums'] },
  metricsGrid: { flexDirection: 'row', gap: 10 }, metricBox: { flex: 1, minWidth: 0, backgroundColor: palette.surfaceMuted, borderRadius: radius.md, padding: 12, gap: 6 }, metricHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  moneyIcon: { width: 28, height: 28, borderRadius: radius.sm, justifyContent: 'center', alignItems: 'center' }, moneyLabel: { flex: 1, color: palette.inkMuted, fontSize: 12, fontWeight: '600' }, moneyValue: { color: palette.ink, fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
  debtRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: palette.border, paddingTop: 14 }, debtValue: { color: palette.ink, fontSize: 15, fontWeight: '800', marginTop: 3, fontVariant: ['tabular-nums'] }, detailButton: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: palette.primary, alignItems: 'center', justifyContent: 'center', ...shadows.btn },
  quickStrip: { flexDirection: 'row', gap: 10 }, quickAction: { flex: 1, minWidth: 0, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: radius.xl, paddingVertical: 16, paddingHorizontal: 8, alignItems: 'center', gap: 10, ...shadows.softCard }, quickIcon: { width: 46, height: 46, borderRadius: radius.md, backgroundColor: palette.surfaceMuted, justifyContent: 'center', alignItems: 'center' }, quickLabel: { color: palette.ink, fontSize: 13, fontWeight: '700' },
  aiShortcut: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: radius.xl, padding: 16, marginTop: 2, ...shadows.softCard }, aiMark: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: palette.primarySoft, justifyContent: 'center', alignItems: 'center' }, aiTitle: { color: palette.ink, fontSize: 15, fontWeight: '800', letterSpacing: -0.2, marginBottom: 2 }, aiArrow: { width: 36, height: 36, borderRadius: radius.pill, backgroundColor: palette.primary, alignItems: 'center', justifyContent: 'center', ...shadows.btn },
});
