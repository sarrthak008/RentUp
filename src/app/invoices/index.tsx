import { router } from 'expo-router';
import { FileText, Plus, Search } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { InvoiceCard } from '@/components/cards/invoice-card';
import { AppText } from '@/components/ui/app-text';
import { EmptyState } from '@/components/ui/empty-state';
import { HeaderButton } from '@/components/ui/header-button';
import { Money } from '@/components/ui/money';
import { SearchBar } from '@/components/ui/search-bar';
import { SegmentedControl } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import {
  listInvoices,
  refreshOverdueInvoices,
  type InvoiceFilter,
} from '@/database/repositories/invoice.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';

const filters: { value: InvoiceFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'partial', label: 'Partial' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'paid', label: 'Paid' },
];

export default function InvoicesScreen() {
  const { colors } = useAppTheme();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<InvoiceFilter>('all');
  const { data, loading, refreshing, refresh } = useAsyncData(async () => {
    await refreshOverdueInvoices();
    return listInvoices({ filter, search });
  });

  useEffect(() => {
    void refresh({ silent: true });
  }, [filter, refresh, search]);

  const invoices = data ?? [];
  const outstanding = invoices.reduce((sum, invoice) => sum + invoice.balance, 0);
  const total = invoices.reduce((sum, invoice) => sum + invoice.total, 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.md, gap: spacing.md }}>
        <View style={[styles.summary, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={{ flex: 1 }}>
            <AppText variant="caption" color="secondary">
              Outstanding shown
            </AppText>
            <Money value={outstanding} variant="title2" color={outstanding > 0 ? 'danger' : 'success'} />
          </View>
          <View style={[styles.summaryDivider, { backgroundColor: colors.divider }]} />
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            <AppText variant="caption" color="secondary">
              Invoiced shown
            </AppText>
            <Money value={total} variant="title3" color="secondary" />
          </View>
        </View>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search invoice or customer"
        />
        <SegmentedControl options={filters} value={filter} onChange={setFilter} compact />
      </View>

      <FlatList
        data={invoices}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{
          paddingHorizontal: spacing.xl,
          paddingTop: spacing.md,
          paddingBottom: spacing['4xl'],
          gap: spacing.sm,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh({ silent: true })}
            tintColor={colors.accent}
          />
        }
        renderItem={({ item }) => (
          <InvoiceCard
            invoice={item}
            onPress={() => router.push(`/invoices/${item.id}`)}
          />
        )}
        ListEmptyComponent={
          loading ? (
            <View style={{ gap: spacing.sm }}>
              <Skeleton height={86} />
              <Skeleton height={86} />
              <Skeleton height={86} />
            </View>
          ) : (
            <EmptyState
              icon={search ? Search : FileText}
              title={search ? 'No matching invoices' : 'No invoices yet'}
              message={
                search
                  ? 'Try another invoice number or customer name.'
                  : 'Invoices are generated automatically when you create a rental.'
              }
              actionLabel={!search ? 'New rental' : undefined}
              onAction={!search ? () => router.push('/rentals/new') : undefined}
            />
          )
        }
      />
    </View>
  );
}

export function InvoicesHeaderButton() {
  return (
    <HeaderButton icon={Plus} label="New rental" onPress={() => router.push('/rentals/new')} />
  );
}

const styles = StyleSheet.create({
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
  },
  summaryDivider: {
    width: StyleSheet.hairlineWidth,
    height: 36,
  },
});
