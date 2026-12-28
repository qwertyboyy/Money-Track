import { MoneyField } from '@/components/money-field';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { AppButton, Card, EmptyState, ErrorState, Icon, LoadingState, ChoiceRow } from '@/components/ui-kit';
import { DateField } from '@/components/date-field';
import { PrivateAmount } from '@/components/private-amount';
import { useBills } from '@/hooks/use-api-data';
import { usePalette, useThemedStyles } from '@/hooks/use-app-theme';
import { api, getApiErrorMessage } from '@/services/api';
import { enableTaskReminders, refreshDeviceReminders } from '@/services/reminders';
import { useReminderStore } from '@/stores/reminder-store';
import type { Bill } from '@/types/api';
import type { Palette } from '@/constants/design';
import { dateKey } from '@/utils/calendar';
import { formatDate, todayDateInput } from '@/utils/format';

export function BillsPanel({ initialMonth }: { initialMonth?: string }) {
  const styles = useThemedStyles(createStyles);
  const p = usePalette();
  const [month, setMonth] = useState(() => new Date(`${initialMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(initialMonth) ? initialMonth : todayDateInput().slice(0, 7)}-01T12:00:00`));
  const bills = useBills(dateKey(month).slice(0, 7));
  const enabled = useReminderStore((state) => state.options.enabled);
  const [permissionError, setPermissionError] = useState('');
  return <>
    <View style={styles.between}><Text style={styles.heading}>Tagihan rutin</Text><AppButton label="+ Tambah" variant="secondary" onPress={() => router.push('/bill-form')} /></View>
    <Text style={styles.help}>Kos, listrik, air, internet, cicilan, atau pembayaran rutin lainnya. Bulanan sudah dipilih saat menambah tagihan.</Text>
    <View style={styles.between}>
      <Pressable accessibilityRole="button" accessibilityLabel="Bulan sebelumnya" style={styles.nav} onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><Icon name="chevron-left" size={20} color={p.ink} /></Pressable>
      <Text style={styles.heading}>{new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(month)}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Bulan berikutnya" style={styles.nav} onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><Icon name="chevron-right" size={20} color={p.ink} /></Pressable>
    </View>
    {Platform.OS !== 'web' && !enabled && bills.data?.some((bill) => bill.active && bill.reminder_enabled) ? <AppButton label="Aktifkan notifikasi tagihan di HP ini" variant="secondary" onPress={() => { void enableTaskReminders().then(refreshDeviceReminders).catch((error) => setPermissionError(getApiErrorMessage(error))); }} /> : null}
    {permissionError ? <Text style={styles.error}>{permissionError}</Text> : null}
    {bills.isLoading ? <LoadingState /> : bills.isError ? <ErrorState onRetry={() => bills.refetch()} /> : bills.data?.length ? bills.data.map((bill) => <BillCard key={`${bill.id}-${dateKey(month)}`} bill={bill} />) : <EmptyState title="Belum ada tagihan rutin" message="Tambahkan nama tagihan dan tanggal bayar. NARA akan mengingatkan sesuai jadwal." action={<AppButton label="Tambah tagihan pertama" onPress={() => router.push('/bill-form')} />} />}
  </>;
}

function BillCard({ bill }: { bill: Bill }) {
  const styles = useThemedStyles(createStyles);
  const client = useQueryClient();
  const [paying, setPaying] = useState<string | null>(null);
  const [amount, setAmount] = useState(bill.amount ? String(bill.amount) : '');
  const [date, setDate] = useState(todayDateInput());
  const [record, setRecord] = useState('yes');
  const [history, setHistory] = useState(false);
  const invalidate = () => Promise.all(['bills', 'bill', 'transactions', 'financial-summary', 'categories', 'reminder-items'].map((key) => client.invalidateQueries({ queryKey: [key] })));
  const afterChange = async () => { await invalidate(); try { await refreshDeviceReminders(); } catch (error) { Alert.alert('Data tersimpan', `Periksa pengingat: ${getApiErrorMessage(error)}`); } };
  const pay = useMutation({ mutationFn: () => api.post(`/bills/${bill.id}/pay`, { due_date: paying, amount: Number(amount), payment_date: date, record_transaction: record === 'yes' }), onSuccess: async () => { setPaying(null); await afterChange(); } });
  const pause = useMutation({ mutationFn: () => api.put(`/bills/${bill.id}`, { name: bill.name, amount: bill.amount, frequency: bill.frequency, start_date: bill.start_date, reminder_time: bill.reminder_time, timezone: bill.timezone, reminder_enabled: bill.reminder_enabled, active: !bill.active, notes: bill.notes }), onSuccess: afterChange });
  return <Card>
    <View style={styles.between}><Text style={[styles.heading, styles.grow]}>{bill.name}</Text><Pressable accessibilityRole="button" accessibilityLabel={`Ubah tagihan ${bill.name}`} style={styles.nav} onPress={() => router.push({ pathname: '/bill-form', params: { id: String(bill.id) } })}><Text style={styles.link}>Ubah</Text></Pressable></View>
    {bill.amount !== null ? <PrivateAmount value={bill.amount} style={styles.amount} /> : <Text style={styles.help}>Jumlah diisi saat pembayaran</Text>}
    <Text style={styles.help}>{bill.frequency === 'monthly' ? `Setiap bulan, tanggal ${Number(bill.start_date.slice(-2))}` : bill.frequency === 'weekly' ? 'Setiap minggu' : 'Setiap tahun'}{bill.reminder_enabled ? ` · Diingatkan ${bill.reminder_time}` : ' · Pengingat mati'}{!bill.active ? ' · Dijeda' : ''}</Text>
    {bill.due_dates.length ? bill.due_dates.map((due) => {
      const paid = bill.payments.find((payment) => payment.due_date === due);
      return <View key={due} style={styles.entry}>
        <Text style={styles.label}>Bayar pada {formatDate(due)}</Text>
        <Text style={[styles.help, paid ? styles.paid : due < todayDateInput() ? styles.error : undefined]}>{paid ? `Sudah bayar · ${formatDate(paid.payment_date)}` : due < todayDateInput() ? 'Belum bayar · lewat tanggal pembayaran' : 'Belum bayar'}</Text>
        {!paid && paying !== due ? <AppButton label="Sudah bayar" variant="secondary" disabled={pay.isPending} onPress={() => { setAmount(bill.amount ? String(bill.amount) : ''); setDate(todayDateInput()); setPaying(due); }} /> : null}
      </View>;
    }) : <Text style={styles.help}>Tidak ada pembayaran pada bulan ini.{bill.upcoming_dates[0] ? ` Jadwal berikutnya ${formatDate(bill.upcoming_dates[0])}.` : ''}</Text>}
    {paying ? <View style={styles.entry}>
      <MoneyField label="Jumlah yang dibayar (Rp)" value={amount} onChangeText={setAmount} />
      <DateField label="Tanggal kamu membayar" value={date} onChange={setDate} />
      <Text style={styles.label}>Masukkan juga ke uang keluar?</Text>
      <ChoiceRow value={record} onChange={setRecord} options={[{ value: 'yes', label: 'Ya, catat juga' }, { value: 'no', label: 'Sudah saya catat' }]} />
      <Text style={styles.help}>Pilih Sudah saya catat jika pembayaran ini sudah ada di Riwayat.</Text>
      <AppButton label={pay.isPending ? 'Menyimpan…' : 'Simpan pembayaran'} disabled={pay.isPending || Number(amount) <= 0 || !date || date > todayDateInput()} onPress={() => pay.mutate()} />
      <AppButton label="Batal" variant="ghost" disabled={pay.isPending} onPress={() => setPaying(null)} />
    </View> : null}
    {pay.isError || pause.isError ? <Text accessibilityRole="alert" style={styles.error}>{getApiErrorMessage(pay.error || pause.error)}</Text> : null}
    <View style={styles.between}><Pressable accessibilityRole="button" style={styles.touch} disabled={pause.isPending} onPress={() => pause.mutate()}><Text style={styles.link}>{bill.active ? 'Jeda tagihan' : 'Aktifkan lagi'}</Text></Pressable>{bill.payments.length ? <Pressable accessibilityRole="button" style={styles.touch} accessibilityState={{ expanded: history }} onPress={() => setHistory(!history)}><Text style={styles.link}>{history ? 'Tutup riwayat' : 'Riwayat pembayaran'}</Text></Pressable> : null}</View>
    {history ? bill.payments.map((payment) => <View key={payment.id} style={styles.entry}><Text style={styles.label}>Tagihan {formatDate(payment.due_date)}</Text><PrivateAmount value={payment.amount} style={styles.label} /><Text style={styles.help}>Dibayar {formatDate(payment.payment_date)}</Text></View>) : null}
  </Card>;
}

const createStyles = (p: Palette) => StyleSheet.create({ between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, grow: { flex: 1 }, link: { color: p.primary, fontSize: 13, fontWeight: '700' }, heading: { color: p.ink, fontSize: 17, fontWeight: '700' }, label: { color: p.ink, fontSize: 13, fontWeight: '600' }, amount: { color: p.ink, fontSize: 24, fontWeight: '800' }, help: { color: p.inkMuted, fontSize: 12, lineHeight: 19 }, paid: { color: p.income }, error: { color: p.expense, fontSize: 12 }, nav: { minWidth: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, touch: { minHeight: 44, justifyContent: 'center' }, entry: { gap: 8, paddingVertical: 10, borderTopWidth: 1, borderTopColor: p.border } });
