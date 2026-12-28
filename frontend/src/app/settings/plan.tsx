import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Platform, Text } from 'react-native';
import { AppButton, Card, ErrorState, LoadingState } from '@/components/ui-kit';
import { SettingsPage, createSettingsStyles, useSettingsAction } from '@/components/settings-page';
import { MONETIZATION_ENABLED } from '@/constants/monetization';
import { getData } from '@/hooks/use-api-data';
import { useThemedStyles } from '@/hooks/use-app-theme';
import { useAiCredits } from '@/hooks/use-ai-credits';
import { proProducts, purchasePro, restorePro, watchCreditAd } from '@/services/monetization';
import type { BillingStatus } from '@/types/api';

type Product = Awaited<ReturnType<typeof proProducts>>[number];

export default function PlanSettings() {
  return MONETIZATION_ENABLED ? <PlanDetails /> : <Redirect href="/(tabs)/settings" />;
}

function PlanDetails() {
  const styles = useThemedStyles(createSettingsStyles);
  const credits = useAiCredits();
  const client = useQueryClient();
  const status = useQuery({ queryKey: ['billing'], queryFn: () => getData<BillingStatus>('/billing'), enabled: !!credits.data, staleTime: 10000 });
  const [products, setProducts] = useState<Product[]>([]);
  const { busy, notice, setNotice, run } = useSettingsAction();
  const current = status.data?.credits ?? credits.data;
  const billing = status.data?.billing;
  const [productError, setProductError] = useState('');
  useEffect(() => {
    if (!billing?.available || Platform.OS !== 'android' || !billing.products.length) return;
    let active = true;
    void proProducts(billing.products).then((items) => { if (active) setProducts(items); }).catch(() => { if (active) setProductError('Harga paket belum dapat dimuat dari Google Play.'); });
    return () => { active = false; };
  }, [billing?.available, billing?.products]);
  async function refresh() {
    await Promise.all([client.invalidateQueries({ queryKey: ['ai-credits'] }), client.invalidateQueries({ queryKey: ['billing'] })]);
  }
  return <SettingsPage title="Paket & kredit AI" notice={notice}>
    {credits.isLoading ? <LoadingState /> : credits.isError ? <ErrorState onRetry={() => credits.refetch()} /> : current ? <>
      <Card><Text style={styles.name}>{current.unlimited ? 'NARA Pro' : 'NARA Free'}</Text><Text style={styles.label}>{current.unlimited ? 'AI tanpa batas' : current.access_required ? 'Pencatatan manual gratis' : `${current.remaining} kredit AI tersisa`}</Text>
      {!current.unlimited && !current.purchase_required ? <><Text style={styles.description}>{current.weekly_limit} kredit gratis setiap minggu.{current.ads_enabled ? ` Bonus iklan minggu ini: ${current.bonus} kredit.` : ''}</Text><Text style={styles.description}>Diperbarui {new Date(current.resets_at).toLocaleString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: current.timezone })} ({current.timezone}). Kredit tidak diakumulasi ke minggu berikutnya.</Text></> : null}
      <Text style={styles.description}>{current.unlimited ? 'Chat dan pembacaan struk tidak memakai kredit pada paket Pro.' : current.access_required ? 'Catat transaksi, atur tugas, dan kelola tagihan secara manual. Chat AI serta pembacaan foto struk memerlukan akses berbayar.' : 'Satu pesan chat atau satu pembacaan foto struk yang berhasil memakai 1 kredit. Memeriksa dan menyimpan hasilnya tidak memakai kredit tambahan.'}</Text></Card>
      {!current.unlimited && current.ads_enabled ? <Card><Text style={styles.label}>Tambah kredit lewat iklan</Text><Text style={styles.description}>Tonton satu video sampai selesai untuk mendapat {current.reward_credits} kredit tambahan. Kredit ditambahkan setelah iklan diverifikasi.</Text>
      {current.ads_enabled && Platform.OS !== 'web' ? <AppButton label={busy === 'ad' ? 'Menunggu iklan…' : `Tonton iklan · +${current.reward_credits} kredit`} disabled={!!busy} onPress={() => void run('ad', async () => { const earned = await watchCreditAd(); await refresh(); setNotice({ text: earned ? 'Kredit tambahan sudah masuk.' : 'Iklan ditutup sebelum selesai. Kredit belum ditambahkan.' }); })} /> : <Text style={styles.description}>{Platform.OS === 'web' ? 'Iklan penambah kredit tersedia melalui aplikasi HP ketika layanan iklan aktif.' : 'Iklan penambah kredit belum tersedia. Kredit gratis tetap diperbarui setiap minggu.'}</Text>}
      <AppButton label="Perbarui saldo kredit" variant="ghost" disabled={!!busy} onPress={() => void run('refresh', refresh)} /></Card> : null}
      {current.purchase_required && !current.unlimited ? <Card><Text style={styles.name}>NARA AI</Text><Text style={styles.description}>Catat transaksi lewat percakapan dan ubah foto struk menjadi rincian belanja yang bisa diperiksa sebelum disimpan.</Text><Text style={styles.label}>Pembelian belum dibuka</Text><Text style={styles.description}>Harga, kredit yang termasuk, dan cara pembayaran akan ditampilkan sebelum pembelian tersedia.</Text>{status.isError ? <ErrorState onRetry={() => status.refetch()} /> : null}</Card> : <Card><Text style={styles.name}>{current.unlimited ? 'Kelola langganan' : 'NARA Pro'}</Text><Text style={styles.description}>AI tanpa batas untuk chat dan foto struk selama langganan aktif.</Text>
      {current.unlimited ? <AppButton label="Kelola di Google Play" variant="secondary" disabled={!!busy} onPress={() => void run('manage', () => Linking.openURL(`https://play.google.com/store/account/subscriptions?package=${encodeURIComponent(billing?.package ?? 'com.nara.personalassistant')}`).then(() => {}))} />
      : !billing?.available ? <Text style={styles.description}>Langganan berbayar belum dibuka. Harga akan ditampilkan di sini saat tersedia.</Text>
      : Platform.OS !== 'android' ? <Text style={styles.description}>Pembelian paket tersedia melalui aplikasi Android NARA.</Text>
      : <>{products.map((product) => <AppButton key={product.id} label={`Berlangganan · ${product.displayPrice}`} disabled={!!busy} onPress={() => void run('purchase', async () => { const result = await purchasePro(product.id, billing.account_id); await refresh(); setNotice({ text: result.unlimited ? 'NARA Pro aktif. Selamat menikmati AI tanpa batas dan bebas iklan.' : 'Pembelian diverifikasi, tetapi masa langganan sudah tidak aktif.' }); })} />)}{productError ? <Text style={styles.errorText}>{productError}</Text> : products.length === 0 ? <LoadingState label="Memuat harga Google Play…" /> : null}</>}
      {billing?.available && Platform.OS === 'android' ? <AppButton label="Pulihkan pembelian" variant="secondary" disabled={!!busy} onPress={() => void run('restore', async () => { await restorePro(billing.products); await refresh(); setNotice({ text: 'Langganan berhasil dipulihkan.' }); })} /> : null}
      {status.isError ? <ErrorState onRetry={() => status.refetch()} /> : null}
      </Card>}
    </> : null}
  </SettingsPage>;
}
