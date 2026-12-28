import { MoneyField } from '@/components/money-field';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppButton, Card, ChoiceRow } from '@/components/ui-kit';
import { DateField } from '@/components/date-field';
import { PrivateAmount } from '@/components/private-amount';
import { frequencyLabel } from '@/components/planning-fields';
import { usePalette, useThemedStyles } from '@/hooks/use-app-theme';
import { useRecurringSchedules } from '@/hooks/use-api-data';
import { api, getApiErrorMessage } from '@/services/api';
import type { Debt, FinancialSummary } from '@/types/api';
import type { Palette } from '@/constants/design';
import { formatDate, todayDateInput } from '@/utils/format';

function MoneyLine({ label, value, strong = false }: { label: string; value: number; strong?: boolean }) {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.line}><Text style={[styles.meta, styles.grow]}>{label}</Text><PrivateAmount value={value} style={strong ? styles.value : styles.smallValue} /></View>;
}

export function FinancialOverview({ summary }: { summary: FinancialSummary }) {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();
  const client = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [opening, setOpening] = useState(String(summary.opening_balance ?? 0));
  const [incomeDate, setIncomeDate] = useState(summary.next_income_date || '');
  const [breakdown, setBreakdown] = useState(false);
  const [planningDate, setPlanningDate] = useState(false);
  const save = useMutation({ mutationFn: () => api.put('/financial/settings', { opening_balance: Number(opening) }), onSuccess: async () => { setEditing(false); await client.invalidateQueries({ queryKey: ['financial-summary'] }); } });
  const saveDate = useMutation({ mutationFn: () => api.put('/financial/settings', { opening_balance: summary.opening_balance, next_income_date: incomeDate || null }), onSuccess: async () => { setPlanningDate(false); await client.invalidateQueries({ queryKey: ['financial-summary'] }); } });
  const busy = save.isPending || saveDate.isPending;
  if (editing) return <Card>
    <Text style={styles.person}>Isi saldo awal</Text>
    <Text style={styles.meta}>Berapa uangmu sebelum mulai mencatat di NARA? Jumlahkan uang tunai, rekening, dan dompet digitalmu.</Text>
    <MoneyField label="Saldo awal (Rp)" value={opening} onChangeText={setOpening} allowNegative placeholder="Contoh: 500.000" />
    <Text style={styles.meta}>Contoh: mulai dengan Rp500.000, lalu belanja Rp50.000. Sisa uang menjadi Rp450.000. Kalau mulai dari nol, isi 0.</Text>
    <Text style={styles.meta}>Jika sudah ada catatan, isi jumlah uang sebelum catatan pertama. Uang yang baru diterima dicatat lewat Uang masuk.</Text>
    {save.isError ? <Text accessibilityRole="alert" style={styles.error}>{getApiErrorMessage(save.error)}</Text> : null}
    <AppButton label={save.isPending ? 'Menyimpan…' : 'Simpan saldo awal'} disabled={busy || !opening || !Number.isFinite(Number(opening))} onPress={() => save.mutate()} />
    <AppButton label="Batal" variant="ghost" disabled={busy} onPress={() => setEditing(false)} />
  </Card>;
  return <Card>
    <Text style={styles.label}>Sisa uang saya</Text>
    <PrivateAmount value={summary.cash_balance} style={styles.bigValue} />
    <Text style={styles.meta}>Dihitung dari saldo awal dan catatan uang sampai hari ini.</Text>
    <View style={styles.divider} />
    <MoneyLine label="Uang masuk bulan ini" value={summary.income} />
    <MoneyLine label="Uang keluar bulan ini" value={summary.expense} />
    <View style={styles.divider} />
    <View style={styles.line}>
      <Text style={[styles.meta, styles.grow]}>Saldo awal</Text>
      <PrivateAmount value={summary.opening_balance} style={styles.smallValue} />
      <Pressable accessibilityRole="button" accessibilityLabel="Isi atau ubah saldo awal" accessibilityState={{ expanded: false }} disabled={busy} onPress={() => { save.reset(); setOpening(String(summary.opening_balance ?? 0)); setEditing(true); }} style={styles.touch}><Text style={styles.link}>Ubah</Text></Pressable>
    </View>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: breakdown }} onPress={() => setBreakdown(!breakdown)} style={styles.touch}><Text style={styles.link}>{breakdown ? 'Tutup rencana pembayaran' : 'Lihat uang untuk pembayaran mendatang'}</Text></Pressable>
    {breakdown ? <>
      <Text style={styles.label}>Pembayaran sampai {formatDate(summary.available_until)}</Text>
      <MoneyLine label="Tagihan yang belum dibayar" value={summary.obligation_details?.bills ?? 0} /><Text style={styles.meta}>Tagihan yang jumlahnya belum diisi belum termasuk dalam perkiraan.</Text>
      <MoneyLine label="Utang yang perlu dibayar" value={summary.obligation_details?.debts ?? 0} />
      <MoneyLine label="Pengeluaran otomatis berikutnya" value={summary.obligation_details?.recurring_expenses ?? 0} />
      <MoneyLine label="Pengeluaran yang dijadwalkan" value={summary.obligation_details?.future_expenses ?? 0} />
      <MoneyLine label="Total yang perlu disiapkan" value={summary.upcoming_obligations} strong />
      <View style={styles.divider} />
      <Text style={styles.label}>Perkiraan sisa setelah dibayar</Text>
      <PrivateAmount value={summary.available_balance} style={[styles.value, { color: summary.available_balance < 0 ? palette.expense : palette.income }]} />
      <Text style={styles.meta}>Sisa uang dikurangi pembayaran di atas. Uang yang masih dipinjam orang lain belum dihitung.</Text>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: planningDate }} disabled={busy} onPress={() => { setIncomeDate(summary.next_income_date || ''); setPlanningDate(!planningDate); }} style={styles.touch}><Text style={styles.link}>{planningDate ? 'Tutup pilihan tanggal' : 'Ubah batas tanggal perhitungan'}</Text></Pressable>
      {planningDate ? <>
        <DateField label="Kapan uang berikutnya akan masuk?" value={incomeDate} onChange={setIncomeDate} optional />
        <Text style={styles.meta}>Contoh: tanggal gajian. Jika dikosongkan, hitung pembayaran untuk 30 hari ke depan. Tanggal ini tidak mencatat pemasukan otomatis.</Text>
        {saveDate.isError ? <Text accessibilityRole="alert" style={styles.error}>{getApiErrorMessage(saveDate.error)}</Text> : null}
        <AppButton label={saveDate.isPending ? 'Menyimpan…' : 'Simpan tanggal'} disabled={busy || (!!incomeDate && incomeDate <= todayDateInput())} onPress={() => saveDate.mutate()} />
      </> : null}
    </> : null}
  </Card>;
}

export function DebtPaymentCard({ debt }: { debt: Debt }) {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();
  const client = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [history, setHistory] = useState(false);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayDateInput());
  const [record, setRecord] = useState('yes');
  const [requestId, setRequestId] = useState(randomUUID);
  const remaining = debt.remaining_amount ?? (debt.status === 'paid' ? 0 : debt.amount);
  const save = useMutation({
    mutationFn: () => api.post(`/debts/${debt.id}/pay`, { amount: Number(amount), payment_date: date, record_transaction: record === 'yes', request_id: requestId }),
    onSuccess: async () => { setEditing(false); setAmount(''); setRequestId(randomUUID()); await Promise.all(['debts', 'transactions', 'financial-summary', 'categories'].map((key) => client.invalidateQueries({ queryKey: [key] }))); },
  });
  return <Card>
    <View style={styles.line}><View style={styles.grow}><Text style={styles.meta}>{debt.type === 'debt' ? 'Saya meminjam dari' : 'Uang saya dipinjam oleh'}</Text><Text style={styles.person}>{debt.person_name}</Text></View><Text style={[styles.label, { color: debt.status === 'paid' ? palette.income : debt.status === 'overdue' ? palette.expense : palette.warning }]}>{debt.status === 'paid' ? 'Lunas' : debt.status === 'overdue' ? 'Lewat tanggal bayar' : 'Belum lunas'}</Text></View>
    <Text style={styles.meta}>{debt.type === 'debt' ? 'Masih perlu saya bayar' : 'Belum dikembalikan ke saya'}</Text><PrivateAmount value={remaining} style={styles.bigValue} />
    <MoneyLine label="Jumlah yang dipinjam" value={debt.amount} /><MoneyLine label={debt.type === 'debt' ? 'Sudah saya bayar' : 'Sudah dikembalikan'} value={debt.paid_amount ?? 0} />
    <Text style={styles.meta}>Batas pembayaran: {debt.due_date ? formatDate(debt.due_date) : 'Belum ditentukan'}</Text>
    {remaining > 0 && !editing ? <AppButton label={debt.type === 'debt' ? 'Saya sudah membayar' : 'Uang sudah dikembalikan'} variant="secondary" onPress={() => { setAmount(String(remaining)); setRequestId(randomUUID()); setEditing(true); }} /> : null}
    {editing ? <>
      <MoneyField label="Berapa yang dibayar? (Rp)" value={amount} onChangeText={setAmount} />
      <DateField label="Tanggal pembayaran" value={date} onChange={setDate} />
      <Text style={styles.label}>Masukkan juga ke catatan uang {debt.type === 'debt' ? 'keluar' : 'masuk'}?</Text>
      <ChoiceRow value={record} onChange={setRecord} options={[{ value: 'yes', label: 'Ya, catat juga' }, { value: 'no', label: 'Sudah saya catat' }]} />
      <Text style={styles.meta}>Kalau pembayaran ini sudah ada di Riwayat, pilih Sudah saya catat agar tidak dihitung dua kali.</Text>
      {save.isError ? <Text accessibilityRole="alert" style={styles.error}>{getApiErrorMessage(save.error)}</Text> : null}
      <AppButton label={save.isPending ? 'Menyimpan…' : 'Simpan pembayaran'} disabled={save.isPending || Number(amount) <= 0 || Number(amount) > remaining || !date || date > todayDateInput()} onPress={() => save.mutate()} />
      <AppButton label="Batal" variant="ghost" disabled={save.isPending} onPress={() => setEditing(false)} />
    </> : null}
    {debt.payments?.length ? <><Pressable accessibilityRole="button" accessibilityState={{ expanded: history }} onPress={() => setHistory(!history)} style={styles.touch}><Text style={styles.link}>{history ? 'Tutup riwayat' : `Riwayat pembayaran (${debt.payments.length})`}</Text></Pressable>{history ? debt.payments.map((payment) => <View key={payment.id}><MoneyLine label={formatDate(payment.payment_date)} value={payment.amount} /><Text style={styles.meta}>{payment.transaction_id ? 'Sudah dimasukkan ke catatan uang' : 'Hanya mengurangi sisa pinjaman'}</Text></View>) : null}</> : null}
  </Card>;
}

export function RecurringTransactions() {
  const styles = useThemedStyles(createStyles);
  const schedules = useRecurringSchedules();
  const client = useQueryClient();
  const [confirm, setConfirm] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);
  const stop = useMutation({ mutationFn: (id: number) => api.delete(`/recurring-schedules/${id}`), onSuccess: async () => { setConfirm(null); await Promise.all(['recurring-schedules', 'financial-summary'].map((key) => client.invalidateQueries({ queryKey: [key] }))); } });
  const transactions = schedules.data?.filter((entry) => entry.kind === 'transaction') ?? [];
  if (schedules.isError) return <AppButton label="Muat ulang catatan otomatis" variant="secondary" onPress={() => schedules.refetch()} />;
  if (!transactions.length) return null;
  return <Card><Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)} style={styles.touch}><Text style={styles.link}>{expanded ? 'Tutup catatan otomatis' : `Catatan otomatis (${transactions.length})`}</Text></Pressable>{expanded ? <><Text style={styles.meta}>NARA membuat catatan uang baru sesuai jadwal di bawah. Ini pencatatan otomatis, bukan pengingat pembayaran.</Text>{transactions.map((entry) => <View key={entry.id} style={styles.stack}>
    <Text style={styles.label}>{entry.payload.description || entry.payload.category}</Text>
    <MoneyLine label={`${frequencyLabel[entry.frequency]} · ${entry.payload.type === 'income' ? 'Uang masuk' : 'Uang keluar'}`} value={Number(entry.payload.amount)} />
    <Text style={styles.meta}>Dicatat lagi pada {formatDate(entry.next_date.slice(0, 10))}{entry.end_date ? ` · sampai ${formatDate(entry.end_date.slice(0, 10))}` : ''}</Text>
    {confirm === entry.id ? <><Text style={styles.meta}>Berhenti membuat catatan otomatis ini? Catatan sebelumnya tetap tersimpan.</Text><AppButton label="Ya, hentikan" disabled={stop.isPending} variant="secondary" onPress={() => stop.mutate(entry.id)} /><AppButton label="Batal" variant="ghost" onPress={() => setConfirm(null)} /></> : <Pressable accessibilityRole="button" onPress={() => setConfirm(entry.id)} style={styles.touch}><Text style={styles.link}>Hentikan catatan otomatis ini</Text></Pressable>}
  </View>)}</> : null}{stop.isError ? <Text style={styles.error}>{getApiErrorMessage(stop.error)}</Text> : null}</Card>;
}

const createStyles = (p: Palette) => StyleSheet.create({ line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 36 }, grow: { flex: 1 }, stack: { gap: 6, paddingTop: 12, borderTopWidth: 1, borderTopColor: p.border }, label: { color: p.ink, fontSize: 13, fontWeight: '700' }, person: { color: p.ink, fontSize: 17, fontWeight: '700' }, meta: { color: p.inkMuted, fontSize: 12, lineHeight: 19 }, bigValue: { color: p.ink, fontSize: 27, fontWeight: '800', fontVariant: ['tabular-nums'] }, value: { color: p.ink, fontSize: 16, fontWeight: '700' }, smallValue: { color: p.ink, fontSize: 14, fontWeight: '600' }, divider: { height: 1, backgroundColor: p.border, marginVertical: 6 }, link: { color: p.primary, fontSize: 13, fontWeight: '700' }, touch: { minHeight: 44, justifyContent: 'center' }, error: { color: p.expense, fontSize: 13 } });
