import { router } from 'expo-router';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  Clock,
  Package,
  Settings,
  TriangleAlert,
  Wallet,
} from 'lucide-react-native';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BarChart } from '@/components/charts/bar-chart';
import { StatCard } from '@/components/cards/stat-card';
import { AppText } from '@/components/ui/app-text';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { HeaderButton } from '@/components/ui/header-button';
import { ListGroup, ListRow } from '@/components/ui/list';
import { Money } from '@/components/ui/money';
import { Skeleton } from '@/components/ui/skeleton';
import { TabHeader } from '@/components/ui/tab-header';
import { getDashboardData } from '@/database/repositories/dashboard.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { useAppStore } from '@/store/app';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { humanRelative } from '@/utils/dates';
import { formatNumber } from '@/utils/money';
import { pluralize } from '@/utils/labels';

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function activityLabel(action: string, entity: string): string {
  const verb = action.replace(/_/g, ' ');
  return `${verb.charAt(0).toUpperCase()}${verb.slice(1)} ${entity.replace(/_/g, ' ')}`;
}

export default function HomeScreen() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const firm = useAppStore((state) => state.firm);
  const { data, loading, refreshing, refresh, error } = useAsyncData(getDashboardData);

  const netCashFlow = (data?.monthly ?? []).reduce(
    (sum, month) => sum + month.revenue - month.expenses,
    0
  );

  const alerts = [
    ...(data?.overdueInvoices ?? []).map((invoice) => ({
      key: `invoice-${invoice.id}`,
      icon: CircleAlert,
      tone: colors.danger,
      title: `${invoice.invoice_number} is overdue`,
      subtitle: `${invoice.customer_name} · ${formatNumber(invoice.balance / 100)} due`,
      onPress: () => router.push(`/invoices/${invoice.id}`),
    })),
    ...(data?.upcomingReturns ?? []).slice(0, 3).map((rental) => ({
      key: `rental-${rental.id}`,
      icon: Clock,
      tone: colors.warning,
      title: `${rental.customer_name} returns soon`,
      subtitle: `${rental.rental_number} · ${humanRelative(rental.expected_return_date)}`,
      onPress: () => router.push(`/rentals/${rental.id}`),
    })),
    ...(data?.lowStock ?? []).slice(0, 3).map((item) => ({
      key: `item-${item.id}`,
      icon: TriangleAlert,
      tone: colors.warning,
      title: `${item.name} is running low`,
      subtitle: `${item.available_stock} ${item.unit} available`,
      onPress: () => router.push(`/items/${item.id}`),
    })),
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <TabHeader
        title={firm?.name || 'RentUp'}
        subtitle={`${greeting()}${firm?.owner_name ? `, ${firm.owner_name}` : ''}`}
        actions={
          <HeaderButton
            icon={Settings}
            label="Settings"
            onPress={() => router.push('/settings')}
          />
        }
      />
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.xl,
          paddingBottom: insets.bottom + 110,
          gap: spacing.xl,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh({ silent: true })}
            tintColor={colors.accent}
          />
        }>
        {error ? (
          <Card variant="outlined">
            <AppText variant="callout" color="danger">
              {error}
            </AppText>
          </Card>
        ) : null}

        {loading && !data ? (
          <View style={{ gap: spacing.lg }}>
            <Skeleton height={140} radius={radius.lg} />
            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <Skeleton height={100} style={{ flex: 1 }} />
              <Skeleton height={100} style={{ flex: 1 }} />
            </View>
            <Skeleton height={190} radius={radius.lg} />
          </View>
        ) : data ? (
          <>
            <View style={[styles.balanceCard, { backgroundColor: colors.accent }]}>
              <View style={styles.balanceTop}>
                <View style={{ gap: 4 }}>
                  <AppText variant="footnote" weight="semibold" style={{ color: 'rgba(255,255,255,0.8)' }}>
                    TOTAL BALANCE
                  </AppText>
                  <Money
                    value={data.balances.total}
                    variant="hero"
                    weight="bold"
                    color="white"
                  />
                </View>
                <View style={styles.walletIcon}>
                  <Wallet size={24} color="#FFFFFF" strokeWidth={1.9} />
                </View>
              </View>
              <View style={styles.balanceSplit}>
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText variant="caption" style={{ color: 'rgba(255,255,255,0.75)' }}>
                    Cash
                  </AppText>
                  <Money value={data.balances.cash} variant="callout" weight="semibold" color="white" />
                </View>
                <View style={{ width: 1, backgroundColor: 'rgba(255,255,255,0.25)' }} />
                <View style={{ flex: 1, gap: 2 }}>
                  <AppText variant="caption" style={{ color: 'rgba(255,255,255,0.75)' }}>
                    Bank
                  </AppText>
                  <Money value={data.balances.bank} variant="callout" weight="semibold" color="white" />
                </View>
              </View>
            </View>

            <View style={styles.grid}>
              <StatCard
                label="Received"
                value={formatNumber(data.received / 100)}
                icon={ArrowDownLeft}
                tone="success"
                caption={`${formatNumber(data.revenue / 100)} invoiced`}
              />
              <StatCard
                label="Outstanding"
                value={formatNumber(data.outstanding / 100)}
                icon={ArrowUpRight}
                tone="danger"
                caption={`${data.counts.invoices} invoices`}
                onPress={() => router.push('/invoices')}
              />
            </View>
            <View style={styles.grid}>
              <StatCard
                label="Active rentals"
                value={String(data.activeRentals + data.partialRentals)}
                icon={ClipboardList}
                tone="accent"
                caption={`${data.partialRentals} partially returned`}
                onPress={() => router.push('/rentals')}
              />
              <StatCard
                label="Available stock"
                value={String(data.availableStock)}
                icon={Package}
                tone="neutral"
                caption={`${data.rentedStock} on rent`}
                onPress={() => router.push('/inventory')}
              />
            </View>

            <Card padded={false} style={{ padding: spacing.lg }}>
              <View style={styles.sectionHeader}>
                <View style={{ gap: 2 }}>
                  <AppText variant="title3">Cash flow</AppText>
                  <AppText variant="caption" color="secondary">
                    Last 6 months · revenue vs expenses
                  </AppText>
                </View>
                <Money
                  value={netCashFlow}
                  variant="footnote"
                  weight="semibold"
                  color={netCashFlow >= 0 ? 'success' : 'danger'}
                />
              </View>
              <View style={{ marginTop: spacing.lg }}>
                <BarChart data={data.monthly} />
              </View>
            </Card>

            <View style={{ gap: spacing.sm }}>
              <View style={styles.sectionHeader}>
                <AppText variant="title3">Needs attention</AppText>
                <AppText variant="caption" color="secondary">
                  {pluralize(alerts.length, 'item')}
                </AppText>
              </View>
              {alerts.length ? (
                <ListGroup>
                  {alerts.map((alert) => {
                    const Icon = alert.icon;
                    return (
                      <ListRow
                        key={alert.key}
                        title={alert.title}
                        subtitle={alert.subtitle}
                        icon={Icon}
                        iconColor={alert.tone}
                        onPress={alert.onPress}
                      />
                    );
                  })}
                </ListGroup>
              ) : (
                <Card variant="flat">
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                    <View
                      style={[styles.okIcon, { backgroundColor: colors.successSoft }]}>
                      <ChevronRight size={18} color={colors.success} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <AppText variant="callout" weight="medium">
                        Everything looks good
                      </AppText>
                      <AppText variant="caption" color="secondary">
                        No overdue invoices, upcoming returns or low stock right now.
                      </AppText>
                    </View>
                  </View>
                </Card>
              )}
            </View>

            <View style={{ gap: spacing.sm }}>
              <View style={styles.sectionHeader}>
                <AppText variant="title3">Recent activity</AppText>
                <AppText
                  variant="caption"
                  color="accent"
                  onPress={() => router.push('/settings/activity')}>
                  View all
                </AppText>
              </View>
              {data.recentActivity.length ? (
                <ListGroup>
                  {data.recentActivity.slice(0, 6).map((log) => (
                    <ListRow
                      key={log.id}
                      title={activityLabel(log.action, log.entity_type)}
                      subtitle={humanRelative(log.created_at)}
                      showChevron={false}
                    />
                  ))}
                </ListGroup>
              ) : (
                <EmptyState
                  icon={ClipboardList}
                  title="No activity yet"
                  message="Rentals, payments and stock changes will appear here."
                  compact
                />
              )}
            </View>

            <View style={styles.summaryStrip}>
              <View style={{ flex: 1 }}>
                <AppText variant="caption" color="secondary">
                  Customers
                </AppText>
                <AppText variant="title3">{data.counts.customers}</AppText>
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="caption" color="secondary">
                  Items
                </AppText>
                <AppText variant="title3">{data.totalItems}</AppText>
              </View>
              <View style={{ flex: 1 }}>
                <AppText variant="caption" color="secondary">
                  Expenses
                </AppText>
                <AppText variant="title3">{data.counts.expenses}</AppText>
              </View>
            </View>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  balanceCard: {
    borderRadius: radius['2xl'],
    padding: spacing.xl,
    gap: spacing.xl,
    shadowColor: '#007AFF',
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  balanceTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  walletIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  balanceSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  grid: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  okIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryStrip: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
});
