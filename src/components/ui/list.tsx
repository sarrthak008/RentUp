import type { LucideIcon } from 'lucide-react-native';
import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View style={styles.sectionHeader}>
      <AppText variant="footnote" weight="semibold" color="secondary" style={styles.sectionTitle}>
        {title.toUpperCase()}
      </AppText>
      {action}
    </View>
  );
}

export function ListGroup({ children, style }: { children: ReactNode; style?: object }) {
  const { colors } = useAppTheme();
  const items = Array.isArray(children) ? children.filter(Boolean) : [children];
  return (
    <View
      style={[
        styles.group,
        { backgroundColor: colors.card, borderColor: colors.border },
        style,
      ]}>
      {items.map((child, index) => (
        <View key={index}>
          {index > 0 ? (
            <View style={[styles.divider, { backgroundColor: colors.divider, marginLeft: spacing.lg }]} />
          ) : null}
          {child}
        </View>
      ))}
    </View>
  );
}

export type ListRowProps = {
  title: string;
  subtitle?: string | null;
  value?: string | null;
  icon?: LucideIcon;
  iconColor?: string;
  right?: ReactNode;
  onPress?: () => void;
  destructive?: boolean;
  disabled?: boolean;
  badge?: ReactNode;
  showChevron?: boolean;
};

export function ListRow({
  title,
  subtitle,
  value,
  icon: Icon,
  iconColor,
  right,
  onPress,
  destructive,
  disabled,
  badge,
  showChevron = true,
}: ListRowProps) {
  const { colors } = useAppTheme();
  const interactive = Boolean(onPress) && !disabled;

  const content = (
    <View style={[styles.row, disabled && { opacity: 0.45 }]}>
      {Icon ? (
        <View style={[styles.iconBox, { backgroundColor: iconColor ? `${iconColor}18` : colors.cardSecondary }]}>
          <Icon size={18} color={iconColor ?? colors.accent} strokeWidth={2.1} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <AppText
            variant="body"
            color={destructive ? 'danger' : 'primary'}
            numberOfLines={1}
            style={{ flexShrink: 1 }}>
            {title}
          </AppText>
          {badge}
        </View>
        {subtitle ? (
          <AppText variant="caption" color="secondary" numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {value ? (
        <AppText variant="callout" color="secondary" numberOfLines={1} style={{ maxWidth: 150 }}>
          {value}
        </AppText>
      ) : null}
      {right}
      {onPress && showChevron ? <ChevronRight size={18} color={colors.textTertiary} /> : null}
    </View>
  );

  if (!interactive) return content;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [pressed && { backgroundColor: colors.cardSecondary }]}>
      {content}
    </Pressable>
  );
}

export function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <AppText variant="callout" color="secondary" style={{ flex: 1 }}>
        {label}
      </AppText>
      <AppText variant="callout" weight="medium" style={{ flex: 1.4, textAlign: 'right' }}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
    marginBottom: -spacing.sm,
  },
  sectionTitle: {
    letterSpacing: 0.6,
    fontSize: 12,
  },
  group: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 50,
  },
  iconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
});
