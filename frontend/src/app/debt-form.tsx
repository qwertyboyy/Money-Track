import { MoneyField } from '@/components/money-field';
import { useThemedStyles, usePalette } from '@/hooks/use-app-theme';
import { DateField } from '@/components/date-field';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text } from 'react-native';

import { AppButton, Card, ChoiceRow, Icon, PageHeader, Screen, TextField } from '@/components/ui-kit';
import { radius, shadows, type Palette } from '@/constants/design';
import { api, getApiErrorMessage } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

type Type = 'debt' | 'receivable';

export default function DebtFormScreen() {
  const styles = useThemedStyles(createStyles);
  const [type, setType] = useState<Type>('debt');
  const [personName, setPersonName] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const token = useAuthStore((state) => state.token);
  const queryClient = useQueryClient();
  const save = useMutation({ mutationFn: () => api.post('/debts', { person_name: personName, type, amount: Number(amount), description: description || null, due_date: dueDate || null }), onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ['debts'] }), queryClient.invalidateQueries({ queryKey: ['financial-summary'] })]); router.back(); }, onError: (error) => Alert.alert('Belum dapat disimpan', getApiErrorMessage(error)) });

  if (!token) return <Redirect href="/(auth)/login" />;
  return <Screen><PageHeader title="Catat pinjaman" subtitle="Pilih siapa yang meminjam uang." action={<CloseButton />} /><ChoiceRow value={type} onChange={setType} options={[{ value: 'debt', label: 'Saya meminjam' }, { value: 'receivable', label: 'Uang saya dipinjam' }]} /><Card><TextField label={type === 'debt' ? 'Meminjam dari siapa?' : 'Siapa yang meminjam uangmu?'} value={personName} onChangeText={setPersonName} placeholder="Contoh: Andi" /><MoneyField label="Jumlah yang dipinjam (Rp)" value={amount} onChangeText={setAmount} placeholder="Contoh: 300.000" /><TextField label="Keterangan (boleh dikosongkan)" value={description} onChangeText={setDescription} placeholder="Keterangan singkat" /><DateField label="Batas pembayaran (jika ada)" value={dueDate} onChange={setDueDate} optional /><Text style={styles.help}>Catatan pinjaman ini tidak mengubah sisa uang. Jika uangnya baru masuk atau keluar, catat juga lewat menu Keuangan.</Text><AppButton label={save.isPending ? 'Menyimpan…' : 'Simpan catatan'} disabled={save.isPending || !personName || !amount} onPress={() => save.mutate()} /></Card></Screen>;
}

function CloseButton() {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();
  return <Pressable accessibilityRole="button" accessibilityLabel="Tutup" onPress={() => router.back()} style={styles.close}><Icon name="x" color={palette.ink} size={18} /></Pressable>;
}
const createStyles = (palette: Palette) => StyleSheet.create({ help: { color: palette.inkMuted, fontSize: 12, lineHeight: 19 }, close: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, alignItems: 'center', justifyContent: 'center', ...shadows.softCard } });
