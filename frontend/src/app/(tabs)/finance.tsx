import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AmountVisibilityButton, PrivateAmount } from '@/components/private-amount';
import { AppButton, Card, ChoiceRow, EmptyState, ErrorState, Icon, LoadingState, PageHeader, Screen } from '@/components/ui-kit';
import { radius, type Palette } from '@/constants/design';
import { usePalette, useThemedStyles } from '@/hooks/use-app-theme';
import { useDebts, useFinancialSummary, useTransactions } from '@/hooks/use-api-data';
import { FinancialOverview, DebtPaymentCard, RecurringTransactions } from '@/components/finance-tools';
import { BillsPanel } from '@/components/bills-panel';
import { formatDate } from '@/utils/format';

type Tab = 'summary' | 'transactions' | 'debts' | 'bills';

export default function FinanceScreen() {
  const params = useLocalSearchParams<{ tab?: Tab; month?: string }>();
  return <FinanceView key={`${params.tab || 'summary'}-${params.month || ''}`} initialTab={params.tab} initialMonth={params.month} />;
}

function FinanceView({ initialTab, initialMonth }: { initialTab?: Tab; initialMonth?: string }) {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();
  const [tab, setTab] = useState<Tab>(initialTab && ['summary', 'transactions', 'debts', 'bills'].includes(initialTab) ? initialTab : 'summary');
  const summary = useFinancialSummary();
  const transactions = useTransactions();
  const debts = useDebts();


  return <Screen>
    <PageHeader title="Keuangan" subtitle="Lihat sisa uang dan catatanmu di sini." action={<AmountVisibilityButton />} />
    <ChoiceRow inline value={tab} onChange={setTab} options={[{ value: 'summary', label: 'Saldo' }, { value: 'transactions', label: 'Riwayat' }, { value: 'bills', label: 'Tagihan' }, { value: 'debts', label: 'Pinjaman' }]} />
    {tab === 'summary' ? <>
      {summary.isLoading ? <LoadingState /> : summary.isError ? <ErrorState onRetry={() => summary.refetch()} /> : summary.data ? <FinancialOverview summary={summary.data} /> : null}
      <AppButton label="Foto struk belanja" variant="secondary" onPress={() => router.push('/receipt-scan')} />
      <View style={styles.actions}><AppButton label="Uang keluar" onPress={() => router.push({ pathname: '/transaction-form', params: { type: 'expense' } })} /><AppButton label="Uang masuk" variant="secondary" onPress={() => router.push({ pathname: '/transaction-form', params: { type: 'income' } })} /></View>
    </> : null}

    {tab === 'transactions' ? <>
      <View style={styles.between}><Text style={styles.caption}>{transactions.data?.meta.total ?? 0} catatan uang</Text><Pressable accessibilityRole="button" onPress={() => router.push('/transaction-form')} style={styles.textButton}><Text style={styles.link}>+ Tambah catatan</Text></Pressable></View>
      <Text style={styles.caption}>Ketuk struk untuk melihat rincian barang. Catatan lain bisa dipakai untuk mencatat transaksi serupa.</Text>
      {transactions.isLoading ? <LoadingState /> : transactions.isError ? <ErrorState onRetry={() => transactions.refetch()} /> : transactions.data?.items.length ? <Card>{transactions.data.items.map((item, index) => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.receipt ? 'Lihat rincian' : 'Catat lagi'} ${item.description || item.category}`} onPress={() => item.receipt ? router.push({ pathname: '/transaction-details', params: { id: String(item.id) } }) : router.push({ pathname: '/transaction-form', params: { type: item.type, amount: String(item.amount), category: item.category, description: item.description || '' } })} style={[styles.transaction, index > 0 && styles.border]}>
        <View style={[styles.typeMark, { backgroundColor: item.type === 'income' ? palette.incomeSoft : palette.expenseSoft }]}><Icon name={item.type === 'income' ? { ios: 'arrow.down.left', android: 'south_west', web: 'south_west' } : { ios: 'arrow.up.right', android: 'north_east', web: 'north_east' }} color={item.type === 'income' ? palette.income : palette.expense} size={18} /></View>
        <View style={styles.grow}><Text style={styles.itemTitle}>{item.description || item.category}</Text><Text style={styles.caption}>{item.category} · {formatDate(item.transaction_date)}</Text></View><PrivateAmount prefix={item.type === 'income' ? '+' : '-'} value={item.amount} style={[styles.transactionAmount, { color: item.type === 'income' ? palette.income : palette.ink }]} />
      </Pressable>)}</Card> : <EmptyState title="Belum ada catatan uang" message="Catat uang masuk atau uang keluar. Semua catatannya akan tampil di sini." action={<AppButton label="Tambah catatan" variant="secondary" onPress={() => router.push('/transaction-form')} />} />}
      <RecurringTransactions />
    </> : null}

    {tab === 'bills' ? <BillsPanel initialMonth={initialMonth} /> : null}

    {tab === 'debts' ? <>
      <View style={styles.between}><Text style={styles.caption}>{debts.data?.meta.total ?? 0} catatan</Text><Pressable accessibilityRole="button" onPress={() => router.push('/debt-form')} style={styles.textButton}><Text style={styles.link}>+ Tambah catatan</Text></Pressable></View>
      <Text style={styles.caption}>Lihat uang yang kamu pinjam dan uangmu yang dipinjam orang lain.</Text>
      {debts.isLoading ? <LoadingState /> : debts.isError ? <ErrorState onRetry={() => debts.refetch()} /> : debts.data?.items.length ? debts.data.items.map((item) => <DebtPaymentCard key={item.id} debt={item} />) : <EmptyState title="Belum ada catatan utang" message="Tambahkan nama orang, jumlah uang, dan tanggal pembayaran jika ada." action={<AppButton label="Tambah catatan" variant="secondary" onPress={() => router.push('/debt-form')} />} />}
    </> : null}
  </Screen>;
}

const createStyles = (palette: Palette) => StyleSheet.create({
  balanceBlock: { gap: 6, paddingBottom: 8 }, balance: { color: palette.ink, fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.7, fontVariant: ['tabular-nums'] }, caption: { color: palette.inkMuted, fontSize: 12, lineHeight: 17, fontWeight: '500' }, periodBadge: { color: palette.ink, fontSize: 11, fontWeight: '700', backgroundColor: palette.border, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.sm },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, moneyRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 42, paddingVertical: 10 }, moneyLabel: { flex: 1, color: palette.inkMuted, fontSize: 13, fontWeight: '600' }, moneyValue: { maxWidth: '58%', color: palette.ink, fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] }, border: { borderTopWidth: 1, borderTopColor: palette.border },
  actions: { gap: 10, paddingTop: 2 }, textButton: { minHeight: 38, justifyContent: 'center' }, link: { color: palette.primary, fontWeight: '700', fontSize: 13 }, error: { color: palette.expense, fontSize: 13, fontWeight: '600' },
  transaction: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 }, typeMark: { width: 38, height: 38, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' }, grow: { flex: 1, minWidth: 0 }, itemTitle: { color: palette.ink, fontSize: 14, lineHeight: 19, fontWeight: '700' }, transactionAmount: { fontSize: 14, fontWeight: '800', maxWidth: '38%', textAlign: 'right', fontVariant: ['tabular-nums'] },
  person: { color: palette.ink, fontSize: 17, lineHeight: 23, fontWeight: '800', marginTop: 2 }, debtAmount: { color: palette.ink, fontSize: 24, fontWeight: '800', fontVariant: ['tabular-nums'] }, pill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill }, pillText: { fontSize: 11, fontWeight: '700' }, confirm: { gap: 10, borderTopWidth: 1, borderTopColor: palette.border, paddingTop: 12 }, buttons: { flexDirection: 'row', gap: 8, alignItems: 'center' },
});
