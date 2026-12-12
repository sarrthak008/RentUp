import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { spacing } from '@/theme';

export function KeyValue({
  label,
  value,
  align = 'space-between',
  strong,
}: {
  label: string;
  value: ReactNode;
  align?: 'space-between' | 'stack';
  strong?: boolean;
}) {
  if (align === 'stack') {
    return (
      <View style={{ gap: 2 }}>
        <AppText variant="caption" color="secondary">
          {label}
        </AppText>
        {typeof value === 'string' ? (
          <AppText variant={strong ? 'title3' : 'callout'} weight={strong ? 'bold' : 'medium'}>
            {value}
          </AppText>
        ) : (
          value
        )}
      </View>
    );
  }
  return (
    <View style={styles.row}>
      <AppText variant="callout" color="secondary" style={{ flex: 1 }}>
        {label}
      </AppText>
      {typeof value === 'string' ? (
        <AppText variant="callout" weight={strong ? 'semibold' : 'medium'} style={{ textAlign: 'right', flexShrink: 1 }}>
          {value}
        </AppText>
      ) : (
        value
      )}
    </View>
  );
}

export function TotalsRow({
  label,
  value,
  emphasis,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <View style={[styles.row, emphasis && styles.emphasisRow]}>
      <AppText variant={emphasis ? 'body' : 'callout'} weight={emphasis ? 'bold' : 'regular'} color={emphasis ? 'primary' : 'secondary'}>
        {label}
      </AppText>
      <AppText variant={emphasis ? 'title3' : 'callout'} weight={emphasis ? 'bold' : 'semibold'} tabular>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.lg,
    paddingVertical: 4,
  },
  emphasisRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'transparent',
    paddingTop: spacing.md,
  },
});
