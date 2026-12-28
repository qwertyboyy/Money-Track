import { useThemedStyles, usePalette } from '@/hooks/use-app-theme';
import { Pressable, StyleSheet, Text, type TextStyle } from 'react-native';

import { Icon } from '@/components/ui-kit';
import { type Palette } from '@/constants/design';
import { usePrivacyStore } from '@/stores/privacy-store';
import { formatMoney } from '@/utils/format';

export function PrivateAmount({ value = 0, prefix = '', style }: { value?: number; prefix?: string; style?: TextStyle | TextStyle[] }) {
  const areAmountsVisible = usePrivacyStore((state) => state.areAmountsVisible);

  return <Text numberOfLines={1} adjustsFontSizeToFit style={style}>{areAmountsVisible ? `${prefix}${formatMoney(value)}` : '••••••••'}</Text>;
}

export function AmountVisibilityButton({ color }: { color?: string }) {
  const styles = useThemedStyles(createStyles);
  const palette = usePalette();

  const areAmountsVisible = usePrivacyStore((state) => state.areAmountsVisible);
  const toggleAmountsVisibility = usePrivacyStore((state) => state.toggleAmountsVisibility);
  const label = areAmountsVisible ? 'Sembunyikan semua nominal' : 'Tampilkan semua nominal';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ expanded: areAmountsVisible }}
      hitSlop={8}
      onPress={toggleAmountsVisibility}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Icon
        name={areAmountsVisible
          ? { ios: 'eye', android: 'visibility', web: 'visibility' }
          : { ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' }}
        color={color ?? palette.inkMuted}
        size={21}
      />
    </Pressable>
  );
}

const createStyles = (palette: Palette) => StyleSheet.create({
  button: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 9999, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border },
  pressed: { backgroundColor: palette.surfaceMuted },
});
