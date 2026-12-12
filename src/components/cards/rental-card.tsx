import { CalendarDays, ChevronRight, Package } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { RentalStatusBadge } from '@/components/cards/status-badge';
import { AppText } from '@/components/ui/app-text';
import { Money } from '@/components/ui/money';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import type { Rental } from '@/types/models';
import { formatDate } from '@/utils/dates';

export function RentalCard({ rental, onPress }: { rental: Rental; onPress?: () => void }) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
        pressed && { opacity: 0.82 },
      ]}>
      <View style={styles.top}>
        <View style={{ flex: 1, gap: 3 }}>
          <View style={styles.titleRow}>
            <AppText variant="callout" weight="semibold" numberOfLines={1}>
              {rental.rental_number}
            </AppText>
            <RentalStatusBadge status={rental.status} size="sm" />
          </View>
          <AppText variant="footnote" color="secondary" numberOfLines={1}>
            {rental.customer_name}
            {rental.site_name ? ` · ${rental.site_name}` : ''}
          </AppText>
        </View>
        <ChevronRight size={18} color={colors.textTertiary} />
      </View>

      <View style={styles.metaRow}>
        <View style={styles.metaItem}>
          <CalendarDays size={14} color={colors.textTertiary} />
          <AppText variant="caption" color="secondary">
            {formatDate(rental.start_date)}
            {rental.expected_return_date ? ` → ${formatDate(rental.expected_return_date)}` : ''}
          </AppText>
        </View>
        {typeof rental.remaining_quantity === 'number' ? (
          <View style={styles.metaItem}>
            <Package size={14} color={colors.textTertiary} />
            <AppText variant="caption" color="secondary">
              {rental.remaining_quantity} out
            </AppText>
          </View>
        ) : null}
      </View>

      <View style={[styles.footer, { borderTopColor: colors.divider }]}>
        <AppText variant="caption" color="secondary">
          {rental.invoice_number ?? 'No invoice'}
        </AppText>
        <View style={{ alignItems: 'flex-end' }}>
          <Money
            value={rental.invoice_balance ?? 0}
            variant="footnote"
            weight="semibold"
            color={(rental.invoice_balance ?? 0) > 0 ? 'primary' : 'success'}
          />
          <AppText variant="tiny" color="tertiary">
            due
          </AppText>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
    gap: spacing.md,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    flexWrap: 'wrap',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.sm,
  },
});
