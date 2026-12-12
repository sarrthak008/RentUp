import { ChevronRight, MapPin, Phone } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Avatar } from '@/components/ui/avatar';
import { Money } from '@/components/ui/money';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import type { Customer } from '@/types/models';

export function CustomerCard({ customer, onPress }: { customer: Customer; onPress?: () => void }) {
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
      <Avatar name={customer.name} size={42} />
      <View style={{ flex: 1, gap: 3 }}>
        <AppText variant="callout" weight="semibold" numberOfLines={1}>
          {customer.name}
        </AppText>
        {customer.company_name ? (
          <AppText variant="caption" color="secondary" numberOfLines={1}>
            {customer.company_name}
          </AppText>
        ) : null}
        <View style={styles.meta}>
          {customer.phone ? (
            <View style={styles.metaItem}>
              <Phone size={12} color={colors.textTertiary} />
              <AppText variant="caption" color="secondary">
                {customer.phone}
              </AppText>
            </View>
          ) : null}
          {(customer.site_count ?? 0) > 0 ? (
            <View style={styles.metaItem}>
              <MapPin size={12} color={colors.textTertiary} />
              <AppText variant="caption" color="secondary">
                {customer.site_count} {customer.site_count === 1 ? 'site' : 'sites'}
              </AppText>
            </View>
          ) : null}
        </View>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        {(customer.outstanding ?? 0) > 0 ? (
          <>
            <Money value={customer.outstanding ?? 0} variant="footnote" weight="semibold" color="danger" />
            <AppText variant="tiny" color="tertiary">
              outstanding
            </AppText>
          </>
        ) : (
          <AppText variant="caption" color="success" weight="medium">
            Clear
          </AppText>
        )}
        {(customer.active_rentals ?? 0) > 0 ? (
          <AppText variant="tiny" color="accent">
            {customer.active_rentals} active
          </AppText>
        ) : null}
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
    padding: spacing.md,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flexWrap: 'wrap',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
