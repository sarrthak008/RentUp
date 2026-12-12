import { router } from 'expo-router';
import { Plus, Users } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CustomerCard } from '@/components/cards/customer-card';
import { EmptyState } from '@/components/ui/empty-state';
import { HeaderButton } from '@/components/ui/header-button';
import { SearchBar } from '@/components/ui/search-bar';
import { Skeleton } from '@/components/ui/skeleton';
import { TabHeader } from '@/components/ui/tab-header';
import { listCustomers } from '@/database/repositories/customer.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';

export default function CustomersScreen() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const { data, loading, refreshing, refresh } = useAsyncData(() => listCustomers({ search }));

  useEffect(() => {
    void refresh({ silent: true });
  }, [refresh, search]);

  const customers = data ?? [];
  const outstanding = customers.reduce((sum, customer) => sum + (customer.outstanding ?? 0), 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <TabHeader
        title="Customers"
        subtitle={`${customers.length} customers · ₹${Math.round(outstanding / 100).toLocaleString('en-IN')} outstanding`}
        actions={
          <HeaderButton
            icon={Plus}
            label="New customer"
            onPress={() => router.push('/customers/new')}
          />
        }>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search name or phone" />
      </TabHeader>

      <FlatList
        data={customers}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{
          paddingHorizontal: spacing.xl,
          paddingTop: spacing.md,
          paddingBottom: insets.bottom + 100,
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
          <CustomerCard
            customer={item}
            onPress={() => router.push(`/customers/${item.id}`)}
          />
        )}
        ListEmptyComponent={
          loading ? (
            <View style={{ gap: spacing.sm, paddingTop: spacing.md }}>
              <Skeleton height={78} />
              <Skeleton height={78} />
              <Skeleton height={78} />
            </View>
          ) : (
            <EmptyState
              icon={Users}
              title={search ? 'No matching customers' : 'Add your first customer'}
              message={
                search
                  ? 'Try a different name or phone number.'
                  : 'Save contact details, sites and rental history in one place.'
              }
              actionLabel={!search ? 'New customer' : undefined}
              onAction={!search ? () => router.push('/customers/new') : undefined}
            />
          )
        }
      />
    </View>
  );
}
