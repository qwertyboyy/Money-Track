import { isRunningInExpoGo } from 'expo';
import { Platform, TurboModuleRegistry } from 'react-native';
import { api } from '@/services/api';
import type { AiCredits, ApiResponse, BillingStatus } from '@/types/api';

export async function loadAds() {
  if (Platform.OS === 'web' || isRunningInExpoGo() || !TurboModuleRegistry.get('RNGoogleMobileAdsModule')) {
    throw new Error('Iklan tersedia pada APK NARA terbaru.');
  }
  const ads = await import('react-native-google-mobile-ads');
  const consent = await ads.AdsConsent.gatherConsent();
  if (!consent.canRequestAds) throw new Error('Iklan belum dapat ditampilkan sesuai pilihan privasi perangkat ini.');
  await ads.default().initialize();
  return ads;
}

export async function watchCreditAd(): Promise<boolean> {
  const ads = await loadAds();
  const unit = Platform.OS === 'android' ? process.env.EXPO_PUBLIC_ADMOB_ANDROID_REWARDED_ID : process.env.EXPO_PUBLIC_ADMOB_IOS_REWARDED_ID;
  if (!unit && !__DEV__) throw new Error('Iklan penambah kredit belum tersedia.');
  const { data } = await api.post<ApiResponse<{ id: string; user_id: string }>>('/ads/rewards');
  const session = data.data;
  const ad = ads.RewardedAd.createForAdRequest(__DEV__ ? ads.TestIds.REWARDED : unit!, {
    requestNonPersonalizedAdsOnly: true,
    serverSideVerificationOptions: { userId: session.user_id, customData: session.id },
  });
  const completed = await new Promise<boolean>((resolve, reject) => {
    let earned = false;
    let settled = false;
    const cleanup: (() => void)[] = [];
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true; cleanup.forEach((remove) => remove()); clearTimeout(timer);
      if (error) reject(error); else resolve(earned);
    };
    const timer = setTimeout(() => finish(new Error('Iklan belum tersedia. Silakan coba lagi.')), 180_000);
    cleanup.push(ad.addAdEventListener(ads.RewardedAdEventType.LOADED, () => { void ad.show().catch(finish); }));
    cleanup.push(ad.addAdEventListener(ads.RewardedAdEventType.EARNED_REWARD, () => { earned = true; }));
    cleanup.push(ad.addAdEventListener(ads.AdEventType.CLOSED, () => finish()));
    cleanup.push(ad.addAdEventListener(ads.AdEventType.ERROR, () => finish(new Error('Iklan belum dapat dimuat. Coba lagi nanti.'))));
    ad.load();
  });
  if (!completed) return false;
  for (let attempt = 0; attempt < 15; attempt++) {
    const result = await api.get<ApiResponse<{ credited: boolean }>>(`/ads/rewards/${session.id}`);
    if (result.data.data.credited) return true;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error('Iklan selesai. Kredit sedang diverifikasi dan akan muncul setelah server menerima konfirmasi.');
}

export async function loadBilling() {
  if (Platform.OS !== 'android' || isRunningInExpoGo()) throw new Error('Pembelian tersedia melalui aplikasi Android NARA.');
  const iap = await import('react-native-iap');
  if (!iap.isNitroReady()) throw new Error('Pasang APK NARA terbaru untuk menggunakan pembelian.');
  await iap.initConnection();
  return iap;
}

export async function proProducts(products: string[]) {
  const iap = await loadBilling();
  const items = await iap.fetchProducts({ skus: products, type: 'subs' });
  return (items ?? []).filter((item) => item.platform === 'android' && item.type === 'subs');
}

async function verifyPurchase(purchase: import('react-native-iap').Purchase): Promise<AiCredits> {
  if (!purchase.purchaseToken || purchase.purchaseState !== 'purchased') throw new Error('Pembayaran masih menunggu penyelesaian di Google Play.');
  const response = await api.post<ApiResponse<BillingStatus>>('/billing/google/verify', { purchase_token: purchase.purchaseToken });
  const iap = await loadBilling();
  await iap.finishTransaction({ purchase, isConsumable: false });
  return response.data.data.credits;
}

export async function purchasePro(productId: string, accountId: string): Promise<AiCredits> {
  const iap = await loadBilling();
  const products = await iap.fetchProducts({ skus: [productId], type: 'subs' });
  const product = products?.find((item) => item.id === productId && item.platform === 'android' && item.type === 'subs');
  if (!product || product.platform !== 'android' || product.type !== 'subs') throw new Error('Paket langganan belum tersedia di Google Play.');
  const offer = product.subscriptionOffers?.find((item) => item.offerTokenAndroid);
  if (!offer?.offerTokenAndroid) throw new Error('Harga langganan belum tersedia di Google Play.');
  return new Promise<AiCredits>((resolve, reject) => {
    let processing = false;
    let settled = false;
    const cleanup: (() => void)[] = [];
    const finish = (error?: Error, credits?: AiCredits) => {
      if (settled) return;
      settled = true;
      cleanup.forEach((remove) => remove()); clearTimeout(timer);
      if (error) reject(error); else resolve(credits!);
    };
    const timer = setTimeout(() => finish(new Error('Pembelian belum selesai. Gunakan Pulihkan pembelian setelah pembayaran selesai.')), 180_000);
    const updated = iap.purchaseUpdatedListener((purchase) => {
      if (purchase.productId !== productId || processing) return;
      processing = true;
      void verifyPurchase(purchase).then((credits) => finish(undefined, credits), (error) => finish(error));
    });
    const failed = iap.purchaseErrorListener((error) => finish(new Error(error.code === iap.ErrorCode.UserCancelled ? 'Pembelian dibatalkan.' : 'Pembelian belum berhasil. Coba lagi.')));
    cleanup.push(() => updated.remove(), () => failed.remove());
    void iap.requestPurchase({ type: 'subs', request: { google: { skus: [productId], obfuscatedAccountId: accountId,
      subscriptionOffers: [{ sku: productId, offerToken: offer.offerTokenAndroid! }] } } }).catch((error) => finish(error));
  });
}

export async function restorePro(productIds: string[]): Promise<AiCredits> {
  const iap = await loadBilling();
  const purchases = await iap.getAvailablePurchases();
  const owned = purchases.filter((purchase) => productIds.includes(purchase.productId));
  for (const purchase of owned) {
    const credits = await verifyPurchase(purchase);
    if (credits.unlimited) return credits;
  }
  throw new Error('Tidak ada langganan NARA aktif pada akun Google Play ini.');
}
