import { StyleSheet, View } from 'react-native';

import { AppText, type TextVariant } from '@/components/ui/app-text';
import { formatCurrency } from '@/utils/money';

export function Money({
  value,
  variant = 'body',
  weight = 'semibold',
  color,
  signed,
}: {
  value: number;
  variant?: TextVariant;
  weight?: 'regular' | 'medium' | 'semibold' | 'bold';
  color?: 'primary' | 'secondary' | 'tertiary' | 'success' | 'warning' | 'danger' | 'accent' | 'white';
  signed?: boolean;
}) {
  const display = signed && value > 0 ? `+${formatCurrency(value)}` : formatCurrency(value);
  return (
    <AppText variant={variant} weight={weight} color={color} tabular>
      {display}
    </AppText>
  );
}

export function AmountPill({
  value,
  tone = 'neutral',
}: {
  value: number;
  tone?: 'neutral' | 'success' | 'danger';
}) {
  const toneColor = tone === 'success' ? 'success' : tone === 'danger' ? 'danger' : 'secondary';
  return (
    <View style={styles.pill}>
      <Money value={value} variant="footnote" weight="semibold" color={toneColor} />
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
  },
});
