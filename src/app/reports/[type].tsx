import { Stack, useLocalSearchParams } from 'expo-router';
import { FileText, Share2 } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DateField } from '@/components/ui/date-field';
import { EmptyState } from '@/components/ui/empty-state';
import { Screen } from '@/components/ui/screen';
import { Skeleton } from '@/components/ui/skeleton';
import { getReport } from '@/database/repositories/report.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { shareReportPdf } from '@/services/pdf';
import { toast } from '@/store/toast';
import { spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { formatDate, todayIso } from '@/utils/dates';
import { formatCurrency } from '@/utils/money';
import type { ReportType } from '@/types/domain';

const validTypes: ReportType[] = [
  'income',
  'expenses',
  'profit',
  'outstanding',
  'customer_outstanding',
  'active_rentals',
  'returns',
  'stock_movements',
  'damages',
  'item_history',
];

function monthStart(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
}

export default function ReportDetailScreen() {
  const params = useLocalSearchParams<{ type: string }>();
  const { colors } = useAppTheme();
  const type = (validTypes.includes(params.type as ReportType) ? params.type : 'income') as ReportType;
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(todayIso());
  const { data: report, loading, refresh } = useAsyncData(() => getReport(type, from, to));

  useEffect(() => {
    void refresh({ silent: true });
  }, [from, refresh, to]);

  const totals = useMemo(
    () =>
      report
        ? report.columns
            .filter((column) => column.money)
            .map((column) => ({ key: column.key, label: column.label, value: report.totals[column.key] ?? 0 }))
        : [],
    [report]
  );

  const share = async () => {
    if (!report) return;
    try {
      await shareReportPdf(report);
    } catch (error) {
      toast.error('Could not share report', error instanceof Error ? error.message : undefined);
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: report?.title ?? 'Report',
          headerRight: report
            ? () => (
                <Pressable accessibilityRole="button" hitSlop={10} onPress={() => void share()}>
                  <Share2 size={20} color={colors.accent} />
                </Pressable>
              )
            : undefined,
        }}
      />
      <Screen>
        <Card variant="outlined" style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <View style={{ flex: 1 }}>
              <DateField label="From" value={from} onChange={(value) => setFrom(value ?? monthStart())} />
            </View>
            <View style={{ flex: 1 }}>
              <DateField label="To" value={to} onChange={(value) => setTo(value ?? todayIso())} />
            </View>
          </View>
          <AppText variant="caption" color="secondary">
            {report?.description ?? 'Loading report data…'}
          </AppText>
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button
              label="This month"
              size="sm"
              variant="tinted"
              onPress={() => {
                setFrom(monthStart());
                setTo(todayIso());
              }}
            />
            <Button
              label="Last 30 days"
              size="sm"
              variant="secondary"
              onPress={() => {
                const now = new Date();
                now.setDate(now.getDate() - 30);
                setFrom(
                  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
                    now.getDate()
                  ).padStart(2, '0')}`
                );
                setTo(todayIso());
              }}
            />
          </View>
        </Card>

        {loading && !report ? (
          <View style={{ gap: spacing.sm }}>
            <Skeleton height={90} />
            <Skeleton height={180} />
          </View>
        ) : report ? (
          <>
            {totals.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                {totals.map((total) => (
                  <Card key={total.key} variant="outlined" style={{ flexGrow: 1, minWidth: 140, gap: 2 }}>
                    <AppText variant="caption" color="secondary">
                      Total {total.label.toLowerCase()}
                    </AppText>
                    <AppText variant="title3" tabular>
                      {formatCurrency(total.value)}
                    </AppText>
                  </Card>
                ))}
              </View>
            ) : null}

            <View style={{ gap: spacing.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <AppText variant="footnote" weight="semibold" color="secondary">
                  {report.rows.length} RECORDS
                </AppText>
                <AppText variant="caption" color="tertiary">
                  {formatDate(report.from)} → {formatDate(report.to)}
                </AppText>
              </View>

              {report.rows.length ? (
                <Card padded={false} style={{ overflow: 'hidden' }}>
                  <ScrollView horizontal showsHorizontalScrollIndicator>
                    <View>
                      <View style={[styles.row, { backgroundColor: colors.cardSecondary }]}>
                        {report.columns.map((column) => (
                          <View
                            key={column.key}
                            style={[
                              styles.cell,
                              { width: column.width ?? (column.money ? 108 : 130) },
                            ]}>
                            <AppText variant="caption" weight="semibold" color="secondary" numberOfLines={1}>
                              {column.label}
                            </AppText>
                          </View>
                        ))}
                      </View>
                      {report.rows.map((row, index) => (
                        <View
                          key={index}
                          style={[
                            styles.row,
                            {
                              backgroundColor: index % 2 ? colors.cardSecondary : colors.card,
                              borderTopColor: colors.divider,
                            },
                          ]}>
                          {report.columns.map((column) => {
                            const value = row[column.key];
                            const text = column.money
                              ? formatCurrency(Number(value ?? 0))
                              : column.date
                                ? formatDate(value ? String(value) : null)
                                : String(value ?? '—');
                            return (
                              <View
                                key={column.key}
                                style={[
                                  styles.cell,
                                  { width: column.width ?? (column.money ? 108 : 130) },
                                ]}>
                                <AppText
                                  variant="caption"
                                  numberOfLines={2}
                                  tabular={column.money}
                                  align={column.align === 'right' ? 'right' : 'left'}>
                                  {text}
                                </AppText>
                              </View>
                            );
                          })}
                        </View>
                      ))}
                    </View>
                  </ScrollView>
                </Card>
              ) : (
                <EmptyState
                  icon={FileText}
                  title="No records for this period"
                  message="Try a wider date range."
                  compact
                />
              )}
            </View>

            <Button label="Share report PDF" icon={Share2} variant="secondary" onPress={() => void share()} />
          </>
        ) : null}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  cell: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    justifyContent: 'center',
  },
});
