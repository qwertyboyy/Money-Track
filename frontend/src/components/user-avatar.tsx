import { Image } from 'expo-image';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { usePalette } from '@/hooks/use-app-theme';
import type { User } from '@/types/api';

export function UserAvatar({ user, size = 44, onLoadError }: { user: User | null; size?: number; onLoadError?: () => void }) {
  const palette = usePalette();
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const uri = user?.avatar_url;
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: palette.primarySoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
    {uri && uri !== failedUri ? <Image accessibilityLabel={`Foto profil ${user?.name}`} source={{ uri }} style={{ width: size, height: size }} contentFit="cover" transition={120} onError={() => { setFailedUri(uri); onLoadError?.(); }} /> : <Text style={{ fontSize: Math.round(size * 0.36), fontWeight: '700', color: palette.primary }}>{user?.name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'N'}</Text>}
  </View>;
}
