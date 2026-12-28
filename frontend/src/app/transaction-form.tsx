import { MoneyField } from '@/components/money-field';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DateField } from '@/components/date-field';
import { DetailToggle, RepeatFields } from '@/components/planning-fields';
import { AppButton, Card, ChoiceRow, ErrorState, Icon, LoadingState, PageHeader, Screen, TextField } from '@/components/ui-kit';
import { useThemedStyles, usePalette } from '@/hooks/use-app-theme';
import { useCategories, useTransactions } from '@/hooks/use-api-data';
import { api, getApiErrorMessage } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';
import type { Frequency, Transaction } from '@/types/api';
import type { Palette } from '@/constants/design';
import { formatDate, formatMoney, todayDateInput } from '@/utils/format';

type Type = 'income' | 'expense';

export default function TransactionFormScreen() {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();
  const params = useLocalSearchParams<{ type?: Type; amount?: string; category?: string; description?: string }>();
  const [type, setType] = useState<Type>(params.type === 'income' ? 'income' : 'expense');
  const [amount, setAmount] = useState(params.amount ?? '');
  const [category, setCategory] = useState(params.category ?? '');
  const [description, setDescription] = useState(params.description ?? '');
  const [date, setDate] = useState(todayDateInput());
  const [details, setDetails] = useState(false);
  const [frequency, setFrequency] = useState<Frequency>('none');
  const [until, setUntil] = useState('');
  const token = useAuthStore((state) => state.token);
  const categories = useCategories();
  const recent = useTransactions();
  const client = useQueryClient();
  const available = categories.data?.[type] ?? [];
  const selectedCategory = available.some((item) => item.name === category) ? category : available[0]?.name ?? '';
  const examples = (recent.data?.items ?? []).filter((item) => item.type === type).filter((item, index, all) => all.findIndex((other) => other.amount === item.amount && other.category === item.category && other.description === item.description) === index).slice(0, 3);
  const save = useMutation({
    mutationFn: () => api.post('/transactions', { type, amount: Number(amount), category: selectedCategory, description: description.trim() || null, transaction_date: date, recurrence: frequency, recurrence_until: until || null, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
    onSuccess: async () => { await Promise.all(['transactions', 'financial-summary', 'recurring-schedules', 'categories'].map((key) => client.invalidateQueries({ queryKey: [key] }))); router.back(); },
  });
  function reuse(item: Transaction) { setAmount(String(item.amount)); setCategory(item.category); setDescription(item.description ?? ''); }
  if (!token) return <Redirect href="/(auth)/login" />;
  return <Screen>
    <PageHeader title={type === 'income' ? 'Catat uang masuk' : 'Catat uang keluar'} subtitle="Isi jumlah uang, lalu pilih jenisnya." action={<Pressable accessibilityRole="button" accessibilityLabel="Tutup" onPress={() => router.back()} style={styles.close}><Icon name="x" color={palette.ink} size={20} /></Pressable>} />
    <AppButton label="Isi dari foto struk" variant="secondary" onPress={() => router.push('/receipt-scan')} />
    <ChoiceRow value={type} onChange={(value) => { setType(value); setCategory(''); }} options={[{ value: 'expense', label: 'Uang keluar' }, { value: 'income', label: 'Uang masuk' }]} />
    {examples.length ? <View style={styles.stack}><Text style={styles.label}>Isi dari catatan terakhir</Text><View style={styles.recent}>{examples.map((item) => <Pressable accessibilityRole="button" accessibilityLabel={`Isi ${item.description || item.category} ${formatMoney(item.amount)}`} key={item.id} onPress={() => reuse(item)} style={styles.chip}><Text numberOfLines={1} style={styles.chipTitle}>{item.description || item.category}</Text><Text style={styles.meta}>{formatMoney(item.amount)}</Text></Pressable>)}</View></View> : null}
    <Card>
      <MoneyField label="Jumlah uang (Rp)" value={amount} onChangeText={setAmount} placeholder="Contoh: 25.000" autoFocus={!amount} />
      {Number(amount) > 0 ? <Text style={styles.meta}>{formatMoney(Number(amount))}</Text> : null}
      <Text style={styles.label}>{type === 'income' ? 'Dari mana uangnya?' : 'Uangnya untuk apa?'}</Text>
      {categories.isLoading ? <LoadingState /> : categories.isError ? <ErrorState onRetry={() => categories.refetch()} /> : <ChoiceRow value={selectedCategory} onChange={setCategory} options={available.map((item) => ({ value: item.name, label: item.name }))} />}
      <Text style={styles.meta}>{date === todayDateInput() ? 'Dicatat untuk hari ini' : `Dicatat untuk ${formatDate(date)}`}</Text>
      <DetailToggle open={details} onPress={() => setDetails(!details)} />
      {details ? <><TextField label="Keterangan (boleh dikosongkan)" value={description} onChangeText={setDescription} placeholder={type === 'income' ? 'Contoh: Gaji bulan ini' : 'Contoh: Makan siang'} maxLength={2000} /><DateField label="Tanggal catatan" value={date} onChange={setDate} /><RepeatFields kind="transaction" value={frequency} until={until} onChange={(value) => { setFrequency(value); if (value === 'none') setUntil(''); }} onUntilChange={setUntil} /></> : null}
      {frequency !== 'none' ? <View style={styles.autoNote}>
        <Text style={styles.label}>Catatan otomatis akan aktif</Text>
        <Text style={styles.meta}>{Number(amount) > 0 ? `${formatMoney(Number(amount))} sebagai ${type === 'income' ? 'uang masuk' : 'uang keluar'}. ` : ''}{frequency === 'daily' ? 'Dicatat setiap hari' : frequency === 'weekly' ? 'Dicatat setiap minggu' : 'Dicatat setiap bulan'}, mulai {formatDate(date)}.</Text>
        <Text style={styles.meta}>Ini tidak mengirim notifikasi atau memindahkan uang. Untuk mengingatkan pembayaran, buat tugas dengan pengingat. Hentikan catatan otomatis melalui Keuangan → Riwayat.</Text>
      </View> : null}
      {save.isError ? <Text accessibilityRole="alert" style={styles.error}>{getApiErrorMessage(save.error)}</Text> : null}
      <AppButton label={save.isPending ? 'Menyimpan…' : frequency === 'none' ? 'Simpan catatan' : 'Aktifkan catatan otomatis'} disabled={save.isPending || Number(amount) <= 0 || !selectedCategory || !date || (!!until && until < date)} onPress={() => save.mutate()} />
    </Card>
  </Screen>;
}
const createStyles = (p: Palette) => StyleSheet.create({ close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, stack: { gap: 8 }, autoNote: { gap: 6, paddingVertical: 12, borderTopWidth: 1, borderTopColor: p.border }, recent: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, chip: { padding: 12, backgroundColor: p.surface, borderWidth: 1, borderColor: p.border, borderRadius: 12, maxWidth: '48%', minHeight: 54 }, chipTitle: { color: p.ink, fontSize: 13, fontWeight: '600' }, label: { color: p.ink, fontSize: 13, fontWeight: '700' }, meta: { color: p.inkMuted, fontSize: 12, lineHeight: 19 }, error: { color: p.expense, fontSize: 13 } });
