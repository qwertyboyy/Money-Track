import { MoneyField } from '@/components/money-field';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { AppButton, Card, ChoiceRow, ErrorState, Icon, LoadingState, PageHeader, Screen, TextField } from '@/components/ui-kit';
import { DateField } from '@/components/date-field';
import { DetailToggle, TimeField, validTime } from '@/components/planning-fields';
import { getData } from '@/hooks/use-api-data';
import { usePalette, useThemedStyles } from '@/hooks/use-app-theme';
import { api, getApiErrorMessage } from '@/services/api';
import { enableTaskReminders, refreshDeviceReminders } from '@/services/reminders';
import { useAuthStore } from '@/stores/auth-store';
import type { Bill, BillFrequency } from '@/types/api';
import type { Palette } from '@/constants/design';
import { dateKey } from '@/utils/calendar';
import { formatDate } from '@/utils/format';

function firstOfNextMonth(): string {
  const now = new Date();
  return dateKey(new Date(now.getFullYear(), now.getMonth() + 1, 1));
}

export default function BillFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const token = useAuthStore((state) => state.token);
  const bill = useQuery({ queryKey: ['bill', id], queryFn: () => getData<Bill>(`/bills/${id}`), enabled: !!id });
  if (!token) return <Redirect href="/(auth)/login" />;
  if (id && bill.isLoading) return <Screen><LoadingState /></Screen>;
  if (id && bill.isError) return <Screen><ErrorState onRetry={() => bill.refetch()} /><AppButton label="Kembali" onPress={() => router.back()} /></Screen>;
  return <BillEditor key={id || 'new'} bill={bill.data} />;
}

function BillEditor({ bill }: { bill?: Bill }) {
  const styles = useThemedStyles(createStyles);
  const p = usePalette();
  const client = useQueryClient();
  const [name, setName] = useState(bill?.name ?? '');
  const [amount, setAmount] = useState(bill?.amount ? String(bill.amount) : '');
  const [start, setStart] = useState(bill?.start_date ?? firstOfNextMonth());
  const [frequency, setFrequency] = useState<BillFrequency>(bill?.frequency ?? 'monthly');
  const [time, setTime] = useState(bill?.reminder_time ?? '09:00');
  const [reminder, setReminder] = useState(bill?.reminder_enabled ?? true);
  const [notes, setNotes] = useState(bill?.notes ?? '');
  const [extra, setExtra] = useState(false);
  const scheduleLocked = !!bill?.payments.length;
  const save = useMutation({
    mutationFn: async () => {
      if (reminder && Platform.OS !== 'web') await enableTaskReminders();
      const data = { name: name.trim(), amount: amount ? Number(amount) : null, start_date: start,
        frequency, reminder_time: time, reminder_enabled: reminder, notes: notes.trim() || null,
        timezone: bill?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone, active: bill?.active ?? true };
      return bill ? api.put(`/bills/${bill.id}`, data) : api.post('/bills', data);
    },
    onSuccess: async () => {
      await Promise.all(['bills', 'bill', 'financial-summary', 'reminder-items'].map((key) => client.invalidateQueries({ queryKey: [key] })));
      try { await refreshDeviceReminders(); }
      catch (error) { Alert.alert('Tagihan tersimpan', `Pengingat belum terjadwal. ${getApiErrorMessage(error)}`); }
      router.back();
    },
  });
  return <Screen>
    <PageHeader title={bill ? 'Ubah tagihan' : 'Tambah tagihan'} subtitle="Atur tanggal dan jam pengingat." action={<Pressable accessibilityRole="button" accessibilityLabel="Tutup" onPress={() => router.back()} style={styles.close}><Icon name="x" color={p.ink} size={20} /></Pressable>} />
    <Card>
      <TextField label="Nama tagihan" value={name} onChangeText={setName} placeholder="Contoh: Kos, listrik, internet" maxLength={255} autoFocus={!bill} />
      <MoneyField label="Jumlah uang (boleh dikosongkan)" value={amount} onChangeText={setAmount} placeholder="Contoh: 300.000" />
      <Text style={styles.help}>Kalau jumlahnya berubah setiap bulan, isi jumlah sebenarnya saat menandai Sudah bayar.</Text>
      {scheduleLocked ? <><Text style={styles.label}>Jadwal mulai {formatDate(start)}</Text><Text style={styles.help}>Untuk mengganti tanggal tagihan yang sudah punya pembayaran, jeda tagihan ini lalu buat jadwal baru. Riwayat lama tetap ada.</Text></> : <DateField label="Tanggal pembayaran pertama" value={start} onChange={setStart} />}
      <Text style={styles.label}>{frequency === 'monthly' ? `Setiap bulan, tanggal ${Number(start.slice(-2))}` : frequency === 'weekly' ? 'Setiap minggu pada hari yang sama' : 'Setiap tahun pada tanggal yang sama'}</Text>
      {frequency === 'monthly' && Number(start.slice(-2)) >= 29 ? <Text style={styles.help}>Jika bulan tersebut tidak punya tanggal ini, gunakan hari terakhir bulan.</Text> : null}
      <View style={styles.row}><View style={styles.grow}><Text style={styles.label}>Ingatkan saya</Text><Text style={styles.help}>Notifikasi pada tanggal pembayaran.</Text></View><Switch accessibilityLabel="Pengingat tagihan" value={reminder} onValueChange={setReminder} trackColor={{ false: p.border, true: p.primary }} thumbColor={p.surface} /></View>
      {reminder ? <TimeField label="Jam pengingat" value={time} onChange={setTime} /> : null}
      {Platform.OS === 'web' && reminder ? <Text style={styles.help}>Untuk menerima notifikasi, buka NARA di HP dan aktifkan pengingatnya.</Text> : null}
      <DetailToggle open={extra} onPress={() => setExtra(!extra)} />
      {extra ? <>
        {!scheduleLocked ? <><Text style={styles.label}>Seberapa sering dibayar?</Text><ChoiceRow value={frequency} onChange={setFrequency} options={[{ value: 'monthly', label: 'Setiap bulan' }, { value: 'weekly', label: 'Setiap minggu' }, { value: 'yearly', label: 'Setiap tahun' }]} /></> : null}
        <TextField label="Catatan (boleh dikosongkan)" value={notes} onChangeText={setNotes} placeholder="Contoh: Nomor pelanggan" multiline maxLength={2000} />
      </> : null}
      <Text style={styles.help}>Tagihan ini mengingatkanmu untuk membayar. Pengeluaran baru dicatat saat kamu memilih Sudah bayar.</Text>
      {save.isError ? <Text accessibilityRole="alert" style={styles.error}>{getApiErrorMessage(save.error)}</Text> : null}
      <AppButton label={save.isPending ? 'Menyimpan…' : 'Simpan tagihan'} disabled={save.isPending || !name.trim() || !start || !validTime(time) || (!!amount && Number(amount) <= 0)} onPress={() => save.mutate()} />
    </Card>
  </Screen>;
}

const createStyles = (p: Palette) => StyleSheet.create({ close: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' }, row: { flexDirection: 'row', gap: 12, alignItems: 'center' }, grow: { flex: 1 }, label: { color: p.ink, fontSize: 13, fontWeight: '700' }, help: { color: p.inkMuted, fontSize: 12, lineHeight: 19 }, error: { color: p.expense, fontSize: 13 } });
