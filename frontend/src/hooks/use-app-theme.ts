import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { darkPalette, lightPalette, type Palette } from '@/constants/design';
import { useThemeStore } from '@/stores/theme-store';

export function useAppTheme() {
  const appearance = useThemeStore((state) => state.appearance);
  const system = useColorScheme();
  const isDark = appearance === 'dark' || (appearance === 'system' && system === 'dark');
  return { palette: isDark ? darkPalette : lightPalette, isDark };
}

export function usePalette(): Palette { return useAppTheme().palette; }

export function useThemedStyles<T>(factory: (palette: Palette) => T): T {
  const palette = usePalette();
  return useMemo(() => factory(palette), [factory, palette]);
}
