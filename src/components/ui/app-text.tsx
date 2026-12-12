import { StyleSheet, Text, type TextProps } from 'react-native';

import { useAppTheme } from '@/theme/use-app-theme';
import { fontSize, fontWeight } from '@/theme';

export type TextVariant =
  | 'hero'
  | 'largeTitle'
  | 'title1'
  | 'title2'
  | 'title3'
  | 'body'
  | 'callout'
  | 'subheadline'
  | 'footnote'
  | 'caption'
  | 'tiny';

type TextColor = 'primary' | 'secondary' | 'tertiary' | 'accent' | 'success' | 'warning' | 'danger' | 'white';

export type AppTextProps = TextProps & {
  variant?: TextVariant;
  weight?: keyof typeof fontWeight;
  color?: TextColor;
  align?: 'left' | 'center' | 'right';
  tabular?: boolean;
};

const variantWeight: Record<TextVariant, keyof typeof fontWeight> = {
  hero: 'bold',
  largeTitle: 'bold',
  title1: 'bold',
  title2: 'semibold',
  title3: 'semibold',
  body: 'regular',
  callout: 'regular',
  subheadline: 'regular',
  footnote: 'regular',
  caption: 'regular',
  tiny: 'semibold',
};

const lineHeight: Record<TextVariant, number> = {
  hero: 40,
  largeTitle: 36,
  title1: 30,
  title2: 26,
  title3: 24,
  body: 22,
  callout: 21,
  subheadline: 20,
  footnote: 18,
  caption: 16,
  tiny: 14,
};

export function AppText({
  variant = 'body',
  weight,
  color = 'primary',
  align,
  tabular,
  style,
  ...rest
}: AppTextProps) {
  const { colors } = useAppTheme();
  const resolved = {
    primary: colors.text,
    secondary: colors.textSecondary,
    tertiary: colors.textTertiary,
    accent: colors.accent,
    success: colors.success,
    warning: colors.warning,
    danger: colors.danger,
    white: '#FFFFFF',
  }[color];

  return (
    <Text
      {...rest}
      style={[
        styles.base,
        {
          color: resolved,
          fontSize: fontSize[variant],
          lineHeight: lineHeight[variant],
          fontWeight: fontWeight[weight ?? variantWeight[variant]],
          textAlign: align,
        },
        tabular && styles.tabular,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    letterSpacing: -0.2,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
