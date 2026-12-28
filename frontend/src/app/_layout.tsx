import { useAppTheme } from '@/hooks/use-app-theme';
import { StatusBar } from 'expo-status-bar';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { AppButton } from '@/components/ui-kit';

import { AppProvider } from '@/providers/app-provider';
import { ReminderBridge } from '@/components/reminder-bridge';
import { AppLockGate } from '@/components/app-lock-gate';
import { StartupSplash } from '@/components/startup-splash';
import { useThemeStore } from '@/stores/theme-store';

import { useAuthStore } from '@/stores/auth-store';

SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 250, fade: true });

function RootNavigator() {
  const { palette, isDark } = useAppTheme();
  const themeHydrated = useThemeStore((state) => state.hydrated);
  const hydrateTheme = useThemeStore((state) => state.hydrate);

  const isHydrated = useAuthStore((state) => state.isHydrated);
  const hydrate = useAuthStore((state) => state.hydrate);
  const hydrationError = useAuthStore((state) => state.hydrationError);

  useEffect(() => {
    hydrate();
    void hydrateTheme().catch(() => {});
  }, [hydrate, hydrateTheme]);

  useEffect(() => {
    if (isHydrated && themeHydrated) SplashScreen.hideAsync();
  }, [isHydrated, themeHydrated]);

  if (!isHydrated || !themeHydrated) return <StartupSplash />;
  if (hydrationError) return <View style={{ flex: 1, justifyContent: 'center', padding: 28, gap: 20, backgroundColor: palette.background }}><Text accessibilityRole="alert" style={{ color: palette.ink, textAlign: 'center' }}>{hydrationError}</Text><AppButton label="Buka kembali sesi" onPress={() => void hydrate()} /></View>;

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <AppLockGate>
        <ReminderBridge />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.background } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="receipt-scan" options={{ presentation: 'modal' }} />
          <Stack.Screen name="transaction-details" />
          <Stack.Screen name="transaction-form" options={{ presentation: 'modal' }} />
          <Stack.Screen name="bill-form" options={{ presentation: 'modal' }} />
          <Stack.Screen name="debt-form" options={{ presentation: 'modal' }} />
          <Stack.Screen name="task-form" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.85, 1], sheetGrabberVisible: true }} />
        </Stack>
      </AppLockGate>
    </>
  );
}

export default function RootLayout() {
  return (
    <AppProvider>
      <RootNavigator />
    </AppProvider>
  );
}
