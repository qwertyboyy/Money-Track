import { useEffect, useState, type ComponentType } from 'react';
import { Platform, Text, View } from 'react-native';
import { MONETIZATION_ENABLED } from '@/constants/monetization';
import { useAiCredits } from '@/hooks/use-ai-credits';
import { usePalette } from '@/hooks/use-app-theme';
import { loadAds } from '@/services/monetization';
import type { BannerAdProps } from 'react-native-google-mobile-ads';

export function AdBanner() {
  const credits = useAiCredits();
  const palette = usePalette();
  const [Ad, setAd] = useState<ComponentType<BannerAdProps> | null>(null);
  const [failed, setFailed] = useState(false);
  const unit = Platform.OS === 'android' ? process.env.EXPO_PUBLIC_ADMOB_ANDROID_BANNER_ID : process.env.EXPO_PUBLIC_ADMOB_IOS_BANNER_ID;
  const show = MONETIZATION_ENABLED && !!credits.data?.ads_enabled && !credits.data.unlimited && Platform.OS !== 'web';
  useEffect(() => {
    if (!show || (!unit && !__DEV__)) return;
    let active = true;
    void loadAds().then((module) => { if (active) setAd(() => module.BannerAd); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [show, unit]);
  if (!show || !Ad || failed) return null;
  const testUnit = Platform.OS === 'android' ? 'ca-app-pub-3940256099942544/6300978111' : 'ca-app-pub-3940256099942544/2934735716';
  return <View style={{ alignItems: 'center', gap: 6 }}><Text style={{ color: palette.inkMuted, fontSize: 10 }}>Iklan</Text><Ad unitId={__DEV__ ? testUnit : unit!} size="BANNER" requestOptions={{ requestNonPersonalizedAdsOnly: true }} onAdFailedToLoad={() => setFailed(true)} /></View>;
}
