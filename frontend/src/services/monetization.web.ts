import type { AiCredits } from '@/types/api';
import type { ProductSubscriptionAndroid } from 'react-native-iap';

const unavailable = () => new Error('Iklan dan pembelian tersedia melalui aplikasi Android NARA.');

export async function loadAds(): Promise<typeof import('react-native-google-mobile-ads')> { throw unavailable(); }
export async function watchCreditAd(): Promise<boolean> { throw unavailable(); }
export async function loadBilling(): Promise<typeof import('react-native-iap')> { throw unavailable(); }
export async function proProducts(_products: string[]): Promise<ProductSubscriptionAndroid[]> { return []; }
export async function purchasePro(_productId: string, _accountId: string): Promise<AiCredits> { throw unavailable(); }
export async function restorePro(_productIds: string[]): Promise<AiCredits> { throw unavailable(); }
