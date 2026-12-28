import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams, Redirect } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { AppButton, Card, ErrorState, Icon, LoadingState, PageHeader, Screen } from '@/components/ui-kit';
import { getData } from '@/hooks/use-api-data';
import { usePalette } from '@/hooks/use-app-theme';
import { api } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';
import type { Transaction } from '@/types/api';
import { formatDate, formatMoney } from '@/utils/format';

export default function TransactionDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const palette = usePalette();
  const token = useAuthStore((state) => state.token);
  const transaction = useQuery({ queryKey: ['transaction', id], queryFn: () => getData<Transaction>(`/transactions/${id}`), enabled: !!token && /^\d+$/.test(id ?? '') });
  if (!token) return <Redirect href="/(auth)/login" />;
  const data = transaction.data;
  const receipt = data?.receipt;
  return <Screen><PageHeader title={receipt ? 'Rincian belanja' : 'Rincian transaksi'} action={<Pressable accessibilityRole="button" accessibilityLabel="Tutup rincian transaksi" onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/finance')} style={{ padding: 12 }}><Icon name="x" color={palette.ink} /></Pressable>} />
    {transaction.isLoading ? <LoadingState /> : transaction.isError ? <ErrorState onRetry={() => transaction.refetch()} /> : data ? <>
      <Card><Text style={{ color: palette.ink, fontSize: 18, fontWeight: '700' }}>{receipt?.merchant || data.description || data.category}</Text><Text style={{ color: palette.inkMuted }}>{data.category} · {formatDate(data.transaction_date)}</Text><Text style={{ color: palette.ink, fontSize: 26, fontWeight: '700' }}>{formatMoney(data.amount)}</Text></Card>
      {receipt ? <Card>{receipt.items.map((item, index) => <View key={index} style={{ gap: 4, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: palette.border }}><Text style={{ color: palette.ink, fontWeight: '700' }}>{item.name}</Text><View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}><Text style={{ color: palette.inkMuted }}>{item.quantity} × {formatMoney(item.unit_price)}</Text><Text style={{ color: palette.ink }}>{formatMoney(item.total)}</Text></View></View>)}
      {(['tax', 'service_fee', 'discount', 'rounding'] as const).map((key) => receipt[key] ? <View key={key} style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ color: palette.inkMuted }}>{{ tax: 'Pajak', service_fee: 'Biaya layanan', discount: 'Diskon', rounding: 'Pembulatan' }[key]}</Text><Text style={{ color: palette.ink }}>{formatMoney(receipt[key])}</Text></View> : null)}</Card> : null}
      {receipt?.receipt_id ? <Image source={{ uri: `${api.defaults.baseURL}/receipts/${receipt.receipt_id}/photo`, headers: { Authorization: `Bearer ${token}` } }} accessibilityLabel="Foto struk asli" style={{ height: 360, width: '100%', borderRadius: 20 }} contentFit="contain" /> : null}
      <AppButton label="Kembali ke keuangan" variant="secondary" onPress={() => router.replace('/(tabs)/finance')} />
    </> : null}
  </Screen>;
}
