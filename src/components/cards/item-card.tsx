import { ChevronRight, TriangleAlert } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Badge } from '@/components/ui/badge';
import { Money } from '@/components/ui/money';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import type { Item } from '@/types/models';
import { billingTypeShort } from '@/utils/labels';

export function ItemCard({ item, onPress }: { item: Item; onPress?: () => void }) {
  const { colors } = useAppTheme();
  const out = item.available_stock === 0;
  const low = !out && item.min_stock_alert > 0 && item.available_stock <= item.min_stock_alert;
  const tone = out ? 'danger' : low ? 'warning' : 'success';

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
        <View style={styles.titleRow}>
          <AppText variant="callout" weight="semibold" numberOfLines={1} style={{ flexShrink: 1 }}>
            {item.name}
          </AppText>
          {item.category_name ? <Badge label={item.category_name} tone="neutral" size="sm" /> : null}
        </View>
        <AppText variant="caption" color="secondary" numberOfLines={1}>
          {item.sku ? `${item.sku} · ` : ''}
          {item.rented_stock} rented · {item.total_stock} total
        </AppText>
        <View style={styles.stockRow}>
          <Badge
            label={
              out
                ? 'Out of stock'
                : `${item.available_stock} ${item.unit} available`
            }
            tone={tone}
            size="sm"
            dot
          />
          {low ? <TriangleAlert size={13} color={colors.warning} /> : null}
        </View>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Money value={item.rental_rate} variant="callout" weight="semibold" />
        <AppText variant="tiny" color="tertiary">
          per {billingTypeShort(item.billing_type)}
        </AppText>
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  stockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
