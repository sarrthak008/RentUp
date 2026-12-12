import { router } from 'expo-router';
import { ClipboardList, Plus } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RentalCard } from '@/components/cards/rental-card';
import { EmptyState } from '@/components/ui/empty-state';
import { Fab } from '@/components/ui/fab';
import { HeaderButton } from '@/components/ui/header-button';
import { SearchBar } from '@/components/ui/search-bar';
import { SegmentedControl } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { TabHeader } from '@/components/ui/tab-header';
import { listRentals, type RentalFilter } from '@/database/repositories/rental.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';

type Filter = 'active' | 'returned' | 'all';

const filters: { value: Filter; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'returned', label: 'Returned' },
  { value: 'all', label: 'All' },
];

export default function RentalsScreen() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('active');
  const { data, loading, refreshing, refresh } = useAsyncData(() =>
    listRentals({ filter: filter as RentalFilter, search })
  );

  useEffect(() => {
    void refresh({ silent: true });
  }, [filter, refresh, search]);

  const rentals = data ?? [];
  const out = rentals.reduce((sum, rental) => sum + (rental.remaining_quantity ?? 0), 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <TabHeader
        title="Rentals"
        subtitle={`${rentals.length} ${filter === 'active' ? 'active' : ''} rentals · ${out} units out`}
        actions={
          <HeaderButton icon={Plus} label="New rental" onPress={() => router.push('/rentals/new')} />
        }>
        <SearchBar
          value={search}
          onChangeText={setSearch}
          placeholder="Search rental, customer or item"
        />
        <SegmentedControl options={filters} value={filter} onChange={setFilter} compact />
      </TabHeader>

      <FlatList
        data={rentals}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{
          paddingHorizontal: spacing.xl,
          paddingTop: spacing.md,
          paddingBottom: insets.bottom + 100,
          gap: spacing.md,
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
          <RentalCard rental={item} onPress={() => router.push(`/rentals/${item.id}`)} />
        )}
        ListEmptyComponent={
          loading ? (
            <View style={{ gap: spacing.md }}>
              <Skeleton height={148} />
              <Skeleton height={148} />
            </View>
          ) : (
            <EmptyState
              icon={ClipboardList}
              title={
                search
                  ? 'No matching rentals'
                  : filter === 'returned'
                    ? 'No closed rentals yet'
                    : 'No active rentals'
              }
              message={
                search
                  ? 'Try a different search term.'
                  : 'Create a rental to issue equipment and generate an invoice.'
              }
              actionLabel={!search ? 'New rental' : undefined}
              onAction={!search ? () => router.push('/rentals/new') : undefined}
            />
          )
        }
      />
      <Fab onPress={() => router.push('/rentals/new')} label="New rental" />
    </View>
  );
}
