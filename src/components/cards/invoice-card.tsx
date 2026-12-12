import { ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { InvoiceStatusBadge } from '@/components/cards/status-badge';
import { AppText } from '@/components/ui/app-text';
import { Money } from '@/components/ui/money';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import type { Invoice } from '@/types/models';
import { formatDate } from '@/utils/dates';

export function InvoiceCard({ invoice, onPress }: { invoice: Invoice; onPress?: () => void }) {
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
      <View style={{ flex: 1, gap: 4 }}>
        <View style={styles.row}>
          <AppText variant="callout" weight="semibold" numberOfLines={1} style={{ flexShrink: 1 }}>
            {invoice.invoice_number}
          </AppText>
          <InvoiceStatusBadge status={invoice.status} size="sm" />
        </View>
        <AppText variant="footnote" color="secondary" numberOfLines={1}>
          {invoice.customer_name}
        </AppText>
        <AppText variant="caption" color="tertiary">
          Issued {formatDate(invoice.issue_date)}
          {invoice.due_date ? ` · due ${formatDate(invoice.due_date)}` : ''}
        </AppText>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Money value={invoice.total} variant="callout" weight="semibold" />
        {invoice.balance > 0 ? (
          <Money value={invoice.balance} variant="caption" weight="medium" color="danger" />
        ) : (
          <AppText variant="caption" color="success">
            Settled
          </AppText>
        )}
      </View>
      <ChevronRight size={18} color={colors.textTertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
});
