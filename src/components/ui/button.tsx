import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { tapFeedback } from '@/utils/haptics';

export type ButtonVariant = 'primary' | 'secondary' | 'tinted' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';

export type ButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  iconRight?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  iconRight: IconRight,
  loading,
  disabled,
  fullWidth,
  style,
}: ButtonProps) {
  const { colors } = useAppTheme();
  const isDisabled = disabled || loading;

  const palette = {
    primary: { background: colors.accent, text: '#FFFFFF', border: 'transparent' },
    secondary: { background: colors.cardSecondary, text: colors.text, border: 'transparent' },
    tinted: { background: colors.accentSoft, text: colors.accent, border: 'transparent' },
    danger: { background: colors.dangerSoft, text: colors.danger, border: 'transparent' },
    ghost: { background: 'transparent', text: colors.accent, border: 'transparent' },
  }[variant];

  const height = { sm: 34, md: 44, lg: 52 }[size];
  const fontSize = { sm: 'subheadline', md: 'callout', lg: 'body' }[size] as 'subheadline' | 'callout' | 'body';
  const iconSize = size === 'sm' ? 15 : size === 'lg' ? 20 : 18;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={() => {
        tapFeedback();
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.base,
        {
          height,
          borderRadius: radius.md,
          backgroundColor: palette.background,
          borderColor: palette.border,
          paddingHorizontal: size === 'sm' ? spacing.md : spacing.lg,
          opacity: isDisabled ? 0.45 : pressed ? 0.8 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
        fullWidth && styles.fullWidth,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator size="small" color={palette.text} />
      ) : (
        <View style={styles.content}>
          {Icon ? <Icon size={iconSize} color={palette.text} strokeWidth={2.2} /> : null}
          <AppText
            variant={fontSize}
            weight="semibold"
            color="primary"
            style={{ color: palette.text }}
            numberOfLines={1}>
            {label}
          </AppText>
          {IconRight ? <IconRight size={iconSize} color={palette.text} strokeWidth={2.2} /> : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    borderWidth: StyleSheet.hairlineWidth,
    minWidth: 44,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
