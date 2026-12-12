import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { G, Line, Rect } from 'react-native-svg';

import { AppText } from '@/components/ui/app-text';
import { spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { formatCompactCurrency } from '@/utils/money';

export type ChartPoint = { month: string; revenue: number; expenses: number };

function monthLabel(month: string): string {
  const [, m] = month.split('-');
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const index = Number.parseInt(m ?? '1', 10) - 1;
  return names[index] ?? month;
}

export function BarChart({ data, height = 150 }: { data: ChartPoint[]; height?: number }) {
  const { colors } = useAppTheme();
  const [width, setWidth] = useState(0);
  const max = Math.max(1, ...data.flatMap((point) => [point.revenue, point.expenses]));
  const chartHeight = height;
  const groupWidth = width / Math.max(1, data.length);
  const barWidth = Math.min(14, groupWidth * 0.26);
  const gap = 3;
  const baseY = chartHeight;

  const onLayout = (event: LayoutChangeEvent) => {
    setWidth(event.nativeEvent.layout.width);
  };

  return (
    <View>
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: colors.accent }]} />
          <AppText variant="caption" color="secondary">
            Revenue
          </AppText>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: colors.warning }]} />
          <AppText variant="caption" color="secondary">
            Expenses
          </AppText>
        </View>
        <View style={{ flex: 1 }} />
        <AppText variant="caption" color="tertiary">
          Peak {formatCompactCurrency(max)}
        </AppText>
      </View>
      <View onLayout={onLayout} style={{ height: chartHeight + 22 }}>
        {width > 0 ? (
          <Svg width={width} height={chartHeight}>
            {[0.25, 0.5, 0.75, 1].map((ratio) => (
              <Line
                key={ratio}
                x1={0}
                y1={baseY - chartHeight * ratio}
                x2={width}
                y2={baseY - chartHeight * ratio}
                stroke={colors.divider}
                strokeWidth={StyleSheet.hairlineWidth * 2}
                strokeDasharray={ratio === 1 ? undefined : '3,4'}
              />
            ))}
            {data.map((point, index) => {
              const revenueHeight = (point.revenue / max) * (chartHeight - 8);
              const expenseHeight = (point.expenses / max) * (chartHeight - 8);
              const center = groupWidth * index + groupWidth / 2;
              return (
                <G key={point.month}>
                  <Rect
                    x={center - barWidth - gap / 2}
                    y={baseY - revenueHeight}
                    width={barWidth}
                    height={Math.max(2, revenueHeight)}
                    rx={3}
                    fill={colors.accent}
                  />
                  <Rect
                    x={center + gap / 2}
                    y={baseY - expenseHeight}
                    width={barWidth}
                    height={Math.max(2, expenseHeight)}
                    rx={3}
                    fill={colors.warning}
                  />
                </G>
              );
            })}
          </Svg>
        ) : null}
        <View style={{ flexDirection: 'row', height: 22, alignItems: 'flex-end' }}>
          {data.map((point) => (
            <View key={point.month} style={{ width: groupWidth, alignItems: 'center' }}>
              <AppText variant="tiny" color="tertiary">
                {monthLabel(point.month)}
              </AppText>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
