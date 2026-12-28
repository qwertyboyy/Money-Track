import { useThemedStyles } from '@/hooks/use-app-theme';
import { router } from 'expo-router';
import { isAxiosError } from 'axios';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui-kit';
import { spacing, type Palette } from '@/constants/design';
import { getApiErrorMessage } from '@/services/api';
import { completeGoogleWebLogin } from '@/services/google-auth';
import { useAuthStore } from '@/stores/auth-store';

export default function GoogleCallbackScreen() {
  const styles = useThemedStyles(createStyles);

  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const setSession = useAuthStore((state) => state.setSession);

  useEffect(() => {
    if (Platform.OS !== 'web' || started.current) return;
    started.current = true;
    completeGoogleWebLogin()
      .then(async (data) => {
        await setSession(data.token, data.user);
        router.replace('/(tabs)');
      })
      .catch((cause: unknown) => setError(!isAxiosError(cause) && cause instanceof Error ? cause.message : getApiErrorMessage(cause)));
  }, [setSession]);

  return <View style={styles.container}><Text style={styles.message}>{error ?? 'Menyelesaikan login Google…'}</Text><AppButton label="Kembali ke login" variant="ghost" onPress={() => router.replace('/(auth)/login')} /></View>;
}

const createStyles = (palette: Palette) => StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: spacing.lg, gap: spacing.md, backgroundColor: palette.background },
  message: { color: palette.ink, textAlign: 'center', lineHeight: 22 },
});
