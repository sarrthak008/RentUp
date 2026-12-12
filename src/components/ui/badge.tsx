import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

export type BadgeProps = {
  label: string;
  tone?: BadgeTone;
  dot?: boolean;
  size?: 'sm' | 'md';
};

export function Badge({ label, tone = 'neutral', dot, size = 'md' }: BadgeProps) {
  const { colors } = useAppTheme();
  const palette = {
    neutral: { background: colors.cardSecondary, text: colors.textSecondary },
    accent: { background: colors.accentSoft, text: colors.accent },
    success: { background: colors.successSoft, text: colors.success },
    warning: { background: colors.warningSoft, text: colors.warning },
    danger: { background: colors.dangerSoft, text: colors.danger },
  }[tone];

  return (
    <View
      style={[
        styles.base,
        {
          backgroundColor: palette.background,
          paddingHorizontal: size === 'sm' ? spacing.sm : spacing.md,
          paddingVertical: size === 'sm' ? 2 : 4,
        },
      ]}>
      {dot ? <View style={[styles.dot, { backgroundColor: palette.text }]} /> : null}
      <AppText variant={size === 'sm' ? 'tiny' : 'caption'} weight="semibold" style={{ color: palette.text }}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
