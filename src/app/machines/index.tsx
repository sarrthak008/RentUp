import { router } from 'expo-router';
import { Gauge, Plus, Search } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { MachineStatusBadge } from '@/components/cards/status-badge';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { HeaderButton } from '@/components/ui/header-button';
import { Money } from '@/components/ui/money';
import { SearchBar } from '@/components/ui/search-bar';
import { Skeleton } from '@/components/ui/skeleton';
import { listMachines } from '@/database/repositories/machine.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';

export default function MachinesScreen() {
  const { colors } = useAppTheme();
  const [search, setSearch] = useState('');
  const { data, loading, refreshing, refresh } = useAsyncData(() => listMachines(search));

  useEffect(() => {
    void refresh({ silent: true });
  }, [refresh, search]);

  const machines = data ?? [];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.md }}>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search machine or number" />
      </View>
      <FlatList
        data={machines}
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
          <Pressable
            onPress={() => router.push(`/machines/${item.id}`)}
            style={({ pressed }) => [
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
              pressed && { opacity: 0.82 },
            ]}>
            <View style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <AppText variant="callout" weight="semibold" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {item.name}
                </AppText>
                <MachineStatusBadge status={item.status} size="sm" />
              </View>
              <AppText variant="caption" color="secondary">
                {item.machine_number}
                {item.item_name ? ` · ${item.item_name}` : ''}
              </AppText>
              <AppText variant="caption" color="tertiary">
                Meter {item.hour_meter.toFixed(1)} hrs
              </AppText>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 2 }}>
              <Money value={item.hourly_rate} variant="callout" weight="semibold" />
              <AppText variant="tiny" color="tertiary">
                per hour
              </AppText>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          loading ? (
            <View style={{ gap: spacing.sm }}>
              <Skeleton height={88} />
              <Skeleton height={88} />
            </View>
          ) : (
            <EmptyState
              icon={search ? Search : Gauge}
              title={search ? 'No matching machines' : 'No machines yet'}
              message={
                search
                  ? 'Try another machine name or number.'
                  : 'Track hour meters, sessions, invoices and maintenance for your machines.'
              }
              actionLabel={!search ? 'Add machine' : undefined}
              onAction={!search ? () => router.push('/machines/new') : undefined}
            />
          )
        }
      />
      <View style={{ position: 'absolute', right: spacing.xl, bottom: spacing.xl }}>
        <Button icon={Plus} label="Add machine" onPress={() => router.push('/machines/new')} />
      </View>
    </View>
  );
}

export function MachinesHeaderButton() {
  return <HeaderButton icon={Plus} label="Add machine" onPress={() => router.push('/machines/new')} />;
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
  },
});
