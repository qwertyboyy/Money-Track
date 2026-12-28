import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, Redirect } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { AiCreditSummary } from '@/components/ai-credit-summary';
import { DateField } from '@/components/date-field';
import { MoneyField } from '@/components/money-field';
import { AppButton, Card, ChoiceRow, ErrorState, Icon, LoadingState, PageHeader, Screen, TextField } from '@/components/ui-kit';
import { MONETIZATION_ENABLED } from '@/constants/monetization';
import { useCategories } from '@/hooks/use-api-data';
import { useAiCredits } from '@/hooks/use-ai-credits';
import { usePalette, useThemedStyles } from '@/hooks/use-app-theme';
import { api, getApiErrorMessage } from '@/services/api';
import { CameraPermissionError, pickReceiptPhoto, scanReceipt } from '@/services/receipt-photo';
import { useAuthStore } from '@/stores/auth-store';
import type { ApiResponse, ReceiptDraft, Transaction } from '@/types/api';
import type { Palette } from '@/constants/design';
import { formatMoney } from '@/utils/format';
import { receiptForm, receiptPayload, receiptTotal, validReceipt, type ReceiptForm } from '@/utils/receipt-input';

export default function ReceiptScanScreen() {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();
  const token = useAuthStore((state) => state.token);
  const credits = useAiCredits();
  const client = useQueryClient();
  const [draft, setDraft] = useState<ReceiptDraft | null>(null);
  const [form, setForm] = useState<ReceiptForm | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [category, setCategory] = useState('');
  const categories = useCategories();
  const available = categories.data?.expense ?? [];
  const selected = available.some((item) => item.name === category) ? category : available[0]?.name ?? '';
  const scan = useMutation({
    mutationFn: async (camera: boolean) => {
      const photo = await pickReceiptPhoto(camera);
      if (!photo) return null;
      setPreview(photo.uri);
      return scanReceipt(photo);
    },
    onSuccess: (result) => { if (result) { setDraft(result); setForm(receiptForm(result.extracted)); } },
    onSettled: () => {
      if (MONETIZATION_ENABLED) void client.invalidateQueries({ queryKey: ['ai-credits'] });
    },
  });
  const save = useMutation({
    mutationFn: async () => {
      if (!form || !draft) throw new Error('Baca struk terlebih dahulu.');
      const response = await api.post<ApiResponse<Transaction>>(`/receipts/${draft.id}/confirm`, receiptPayload(form, selected));
      return response.data.data;
    },
    onSuccess: async (transaction) => {
      await Promise.all(['transactions', 'financial-summary', 'categories'].map((key) => client.invalidateQueries({ queryKey: [key] })));
      router.replace({ pathname: '/transaction-details', params: { id: String(transaction.id) } });
    },
  });
  function field(key: 'merchant' | 'transaction_date' | 'tax' | 'service_fee' | 'discount' | 'rounding' | 'total', value: string) {
    setForm((current) => current ? { ...current, [key]: value } : current);
  }
  function itemField(index: number, key: 'name' | 'quantity' | 'unit_price' | 'total', value: string) {
    setForm((current) => current ? { ...current, items: current.items.map((item, position) => {
      if (position !== index) return item;
      const next = { ...item, [key]: value };
      if ((key === 'quantity' || key === 'unit_price') && Number.isFinite(Number(next.quantity) * Number(next.unit_price))) next.total = String(Math.round(Number(next.quantity) * Number(next.unit_price) * 100) / 100);
      if (key === 'total' && Number(next.quantity) > 0 && Number.isFinite(Number(value))) next.unit_price = String(Math.round(Number(value) / Number(next.quantity) * 100) / 100);
      return next;
    }) } : current);
  }
  if (!token) return <Redirect href="/(auth)/login" />;
  const busy = scan.isPending || save.isPending;
  const noCredit = MONETIZATION_ENABLED && (!credits.data || (!credits.data.unlimited && (credits.data.remaining ?? 0) < 1));
  return <Screen>
    <PageHeader title={draft ? 'Periksa struk' : 'Foto struk belanja'} subtitle={draft ? 'Pastikan barang dan nominal sudah benar.' : 'Ubah struk menjadi rincian belanja.'} action={<Pressable accessibilityRole="button" accessibilityLabel="Tutup" disabled={busy} onPress={() => router.back()} style={styles.close}><Icon name="x" color={palette.ink} /></Pressable>} />
    {MONETIZATION_ENABLED ? <AiCreditSummary /> : null}
    {preview ? <Image source={{ uri: preview }} style={styles.photo} contentFit="contain" accessibilityLabel="Foto struk belanja yang dipilih" /> : null}
    {!draft ? <Card>
      <Text style={styles.label}>Satu struk, semua barang terinci</Text>
      <Text style={styles.help}>Foto seluruh struk dengan jelas.{MONETIZATION_ENABLED ? ' Pembacaan yang berhasil memakai 1 kredit AI.' : ''} Belum ada transaksi yang disimpan sampai kamu mengonfirmasinya.</Text>
      {Platform.OS !== 'web' ? <AppButton label={scan.isPending ? 'Membaca struk…' : 'Ambil foto struk'} disabled={busy || noCredit} onPress={() => scan.mutate(true)} /> : null}
      <AppButton label={scan.isPending ? 'Membaca struk…' : 'Pilih dari galeri'} variant="secondary" disabled={busy || noCredit} onPress={() => scan.mutate(false)} />
      {noCredit && credits.data ? <AppButton label="Lihat kredit dan paket" variant="ghost" onPress={() => router.push('/settings/plan')} /> : null}
      {MONETIZATION_ENABLED && credits.isError ? <ErrorState onRetry={() => credits.refetch()} /> : null}
      {scan.isPending ? <LoadingState label="Membaca barang, harga, dan total…" /> : null}
      {scan.isError ? <Text accessibilityRole="alert" style={styles.error}>{getApiErrorMessage(scan.error)}</Text> : null}
      {scan.error instanceof CameraPermissionError ? <AppButton label="Buka Pengaturan" variant="ghost" onPress={() => void Linking.openSettings()} /> : null}
    </Card> : null}
    {form && draft ? <>
      {draft.extracted.warnings?.map((warning) => <Text key={warning} style={styles.error}>{warning}</Text>)}
      <Card><TextField label="Nama toko" value={form.merchant} onChangeText={(value) => field('merchant', value)} maxLength={255} /><DateField label="Tanggal belanja" value={form.transaction_date} onChange={(value) => field('transaction_date', value)} />
      <Text style={styles.label}>Kategori pengeluaran</Text>{categories.isLoading ? <LoadingState /> : categories.isError ? <ErrorState onRetry={() => categories.refetch()} /> : <ChoiceRow value={selected} onChange={setCategory} options={available.map((item) => ({ value: item.name, label: item.name }))} />}</Card>
      <Text style={styles.label}>{form.items.length} barang</Text>
      {form.items.map((item, index) => <Card key={index}>
        <View style={styles.between}><Text style={styles.label}>Barang {index + 1}</Text><Pressable accessibilityRole="button" accessibilityLabel={`Hapus barang ${index + 1}`} disabled={busy} onPress={() => setForm({ ...form, items: form.items.filter((_, position) => position !== index) })}><Icon name="x" size={18} color={palette.inkMuted} /></Pressable></View>
        <TextField label={`Nama barang ${index + 1}`} value={item.name} onChangeText={(value) => itemField(index, 'name', value)} maxLength={255} />
        <View style={styles.row}><View style={styles.grow}><TextField label={`Jumlah barang ${index + 1}`} value={item.quantity} keyboardType="decimal-pad" onChangeText={(value) => itemField(index, 'quantity', value.replace(/[^0-9.,]/g, '').replace(',', '.'))} /></View><View style={styles.grow}><MoneyField label={`Harga satuan ${index + 1}`} value={item.unit_price} onChangeText={(value) => itemField(index, 'unit_price', value)} /></View></View>
        <MoneyField label={`Total barang ${index + 1} (Rp)`} value={item.total} onChangeText={(value) => itemField(index, 'total', value)} />
      </Card>)}
      <AppButton label="+ Tambah barang" variant="secondary" disabled={busy || form.items.length >= 100} onPress={() => setForm({ ...form, items: [...form.items, { name: '', quantity: '1', unit_price: '0', total: '0' }] })} />
      <Card><MoneyField label="Pajak (Rp)" value={form.tax} onChangeText={(value) => field('tax', value)} /><MoneyField label="Biaya layanan (Rp)" value={form.service_fee} onChangeText={(value) => field('service_fee', value)} /><MoneyField label="Diskon tambahan (Rp)" value={form.discount} onChangeText={(value) => field('discount', value)} /><MoneyField label="Pembulatan (Rp)" allowNegative value={form.rounding} onChangeText={(value) => field('rounding', value)} />
      <Text style={styles.help}>Total barang sudah termasuk diskon per barang. Isi Diskon tambahan hanya untuk potongan yang belum dihitung.</Text>
      <MoneyField label="Total pada struk (Rp)" value={form.total} onChangeText={(value) => field('total', value)} />
      <Text style={styles.label}>Total rincian: {formatMoney(receiptTotal(form))}</Text>
      {Math.round(receiptTotal(form) * 100) !== Math.round(Number(form.total) * 100) ? <><Text style={styles.error}>Total rincian dan total struk belum sama. Periksa kembali sebelum menyimpan.</Text><AppButton label="Gunakan total rincian" variant="secondary" disabled={receiptTotal(form) <= 0 || !Number.isFinite(receiptTotal(form))} onPress={() => field('total', String(receiptTotal(form)))} /></> : null}
      {save.isError ? <Text accessibilityRole="alert" style={styles.error}>{getApiErrorMessage(save.error)}</Text> : null}
      <AppButton label={save.isPending ? 'Menyimpan…' : 'Simpan transaksi belanja'} disabled={busy || !selected || !validReceipt(form)} onPress={() => save.mutate()} />
      <Text style={styles.help}>Disimpan sebagai satu pengeluaran beserta rincian barang.{MONETIZATION_ENABLED ? ' Konfirmasi tidak memakai kredit tambahan.' : ''}</Text></Card>
    </> : null}
  </Screen>;
}
const createStyles = (p: Palette) => StyleSheet.create({ close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, photo: { width: '100%', height: 240, borderRadius: 20, backgroundColor: p.surfaceMuted }, label: { color: p.ink, fontSize: 14, fontWeight: '700' }, help: { color: p.inkMuted, fontSize: 13, lineHeight: 20 }, error: { color: p.expense, fontSize: 13, lineHeight: 20 }, row: { flexDirection: 'row', gap: 10 }, grow: { flex: 1, minWidth: 0 }, between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' } });
