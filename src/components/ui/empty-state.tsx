import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';

export function EmptyState({
  icon: Icon,
  title,
  message,
  actionLabel,
  onAction,
  compact,
}: {
  icon: LucideIcon;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.container, compact && styles.compact]}>
      <View style={[styles.iconWrap, { backgroundColor: colors.cardSecondary }]}>
        <Icon size={compact ? 22 : 30} color={colors.textTertiary} strokeWidth={1.7} />
      </View>
      <View style={{ gap: 4, alignItems: 'center' }}>
        <AppText variant={compact ? 'callout' : 'title3'} align="center">
          {title}
        </AppText>
        {message ? (
          <AppText variant="footnote" color="secondary" align="center" style={{ maxWidth: 300 }}>
            {message}
          </AppText>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} size={compact ? 'sm' : 'md'} variant="tinted" />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    paddingVertical: spacing['5xl'],
    paddingHorizontal: spacing.xl,
  },
  compact: {
    paddingVertical: spacing['2xl'],
    gap: spacing.md,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
