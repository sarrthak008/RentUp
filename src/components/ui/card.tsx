import type { PropsWithChildren } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { radius, shadow, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';

export type CardProps = PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  onPress?: () => void;
  variant?: 'elevated' | 'flat' | 'outlined';
}>;

export function Card({ children, style, padded = true, onPress, variant = 'elevated' }: CardProps) {
  const { colors, scheme } = useAppTheme();

  const base: ViewStyle = {
    backgroundColor: variant === 'flat' ? colors.cardSecondary : colors.card,
    borderRadius: radius.lg,
    borderWidth: variant === 'outlined' ? StyleSheet.hairlineWidth : 0,
    borderColor: colors.border,
    padding: padded ? spacing.lg : 0,
    ...(variant === 'elevated' ? shadow(scheme) : null),
  };

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [base, pressed && styles.pressed, style]}>
        {children}
      </Pressable>
    );
  }

  return <View style={[base, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.995 }],
  },
});
