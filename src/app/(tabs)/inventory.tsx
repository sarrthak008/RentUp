import { router } from 'expo-router';
import { Archive, FolderOpen, Package, Plus } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ItemCard } from '@/components/cards/item-card';
import { EmptyState } from '@/components/ui/empty-state';
import { HeaderButton } from '@/components/ui/header-button';
import { SearchBar } from '@/components/ui/search-bar';
import { SegmentedControl } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { TabHeader } from '@/components/ui/tab-header';
import { listItems, type ItemFilter } from '@/database/repositories/item.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { useAppTheme } from '@/theme/use-app-theme';
import { spacing } from '@/theme';

type Filter = 'all' | 'low' | 'out' | 'archived';

const filters: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'low', label: 'Low' },
  { value: 'out', label: 'Out' },
  { value: 'archived', label: 'Archived' },
];

export default function InventoryScreen() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const { data, loading, refreshing, refresh } = useAsyncData(() =>
    listItems({ search, filter: filter as ItemFilter })
  );

  useEffect(() => {
    void refresh({ silent: true });
  }, [filter, refresh, search]);

  const items = data ?? [];
  const available = items.reduce((sum, item) => sum + item.available_stock, 0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <TabHeader
        title="Inventory"
        subtitle={`${items.length} items · ${available} units available`}
        actions={
          <>
            <HeaderButton
              icon={FolderOpen}
              label="Categories"
              onPress={() => router.push('/categories')}
            />
            <HeaderButton icon={Plus} label="Add item" onPress={() => router.push('/items/new')} />
          </>
        }>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search items or SKU" />
        <SegmentedControl options={filters} value={filter} onChange={setFilter} compact />
      </TabHeader>

      <FlatList
        data={items}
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
          <ItemCard item={item} onPress={() => router.push(`/items/${item.id}`)} />
        )}
        ListEmptyComponent={
          loading ? (
            <View style={{ gap: spacing.md }}>
              <Skeleton height={96} />
              <Skeleton height={96} />
              <Skeleton height={96} />
            </View>
          ) : (
            <EmptyState
              icon={filter === 'archived' ? Archive : Package}
              title={
                search
                  ? 'No matching items'
                  : filter === 'archived'
                    ? 'No archived items'
                    : filter === 'low'
                      ? 'No low stock items'
                      : filter === 'out'
                        ? 'Nothing is out of stock'
                        : 'Add your first item'
              }
              message={
                search
                  ? 'Try a different search term.'
                  : filter === 'archived'
                    ? 'Archived items will appear here and can be restored.'
                    : 'Keep track of equipment, rates and stock levels.'
              }
              actionLabel={filter === 'all' && !search ? 'Add item' : undefined}
              onAction={filter === 'all' && !search ? () => router.push('/items/new') : undefined}
            />
          )
        }
      />
    </View>
  );
}
