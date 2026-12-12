import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = 'accent',
  caption,
  onPress,
  compact,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  tone?: 'accent' | 'success' | 'warning' | 'danger' | 'neutral';
  caption?: string;
  onPress?: () => void;
  compact?: boolean;
}) {
  const { colors } = useAppTheme();
  const palette = {
    accent: { fg: colors.accent, bg: colors.accentSoft },
    success: { fg: colors.success, bg: colors.successSoft },
    warning: { fg: colors.warning, bg: colors.warningSoft },
    danger: { fg: colors.danger, bg: colors.dangerSoft },
    neutral: { fg: colors.textSecondary, bg: colors.cardSecondary },
  }[tone];

  const body = (
    <View style={{ gap: compact ? spacing.xs : spacing.sm }}>
      <View style={styles.topRow}>
        <View style={[styles.iconWrap, { backgroundColor: palette.bg }]}>
          <Icon size={16} color={palette.fg} strokeWidth={2.2} />
        </View>
        {onPress ? <ChevronRight size={14} color={colors.textTertiary} /> : null}
      </View>
      <View>
        <AppText variant={compact ? 'title3' : 'title2'} tabular numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </AppText>
        <AppText variant="caption" color="secondary" numberOfLines={1}>
          {label}
        </AppText>
        {caption ? (
          <AppText variant="tiny" color="tertiary" numberOfLines={1}>
            {caption}
          </AppText>
        ) : null}
      </View>
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
          pressed && { opacity: 0.8 },
        ]}>
        {body}
      </Pressable>
    );
  }
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>{body}</View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
    justifyContent: 'space-between',
    minHeight: 102,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
