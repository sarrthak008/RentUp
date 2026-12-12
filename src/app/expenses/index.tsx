import { router } from 'expo-router';
import { Plus, Receipt, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Badge } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { HeaderButton } from '@/components/ui/header-button';
import { TextField } from '@/components/ui/input';
import { Money } from '@/components/ui/money';
import { SearchBar } from '@/components/ui/search-bar';
import { Skeleton } from '@/components/ui/skeleton';
import {
  getExpenseTotals,
  listExpenses,
  voidExpense,
} from '@/database/repositories/expense.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { toast } from '@/store/toast';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { formatDate } from '@/utils/dates';
import { paymentModeLabel } from '@/utils/labels';
import type { Expense } from '@/types/models';

export default function ExpensesScreen() {
  const { colors } = useAppTheme();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Expense | null>(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const { data, loading, refreshing, refresh } = useAsyncData(async () => {
    const [expenses, totals] = await Promise.all([listExpenses({ search }), getExpenseTotals()]);
    return { expenses, totals };
  });

  const expenses = data?.expenses ?? [];
  const totals = data?.totals;

  const voidSelected = async () => {
    if (!selected) return;
    if (!reason.trim()) {
      toast.error('Add a reason for voiding this expense');
      return;
    }
    setSaving(true);
    try {
      await voidExpense(selected.id, reason.trim());
      toast.success('Expense voided', 'A reversing ledger entry was recorded.');
      setSelected(null);
      setReason('');
      await refresh();
    } catch (error) {
      toast.error('Could not void expense', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.md, gap: spacing.md }}>
        <View style={[styles.summary, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={{ flex: 1 }}>
            <AppText variant="caption" color="secondary">
              Total expenses
            </AppText>
            <Money value={totals?.total ?? 0} variant="title2" color="danger" />
          </View>
          <View style={{ alignItems: 'flex-end', gap: 2 }}>
            <AppText variant="caption" color="secondary">
              Cash / bank
            </AppText>
            <AppText variant="callout" weight="semibold">
              ₹{((totals?.cash ?? 0) / 100).toFixed(0)} / ₹{((totals?.bank ?? 0) / 100).toFixed(0)}
            </AppText>
            <AppText variant="tiny" color="tertiary">
              {expenses.length} records
            </AppText>
          </View>
        </View>
        <SearchBar value={search} onChangeText={setSearch} placeholder="Search expenses" />
      </View>

      <FlatList
        data={expenses}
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
          <View
            style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={{ flex: 1, gap: 3 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <AppText variant="callout" weight="semibold" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {item.description}
                </AppText>
                <Badge label={item.category} tone="neutral" size="sm" />
              </View>
              <AppText variant="caption" color="secondary">
                {formatDate(item.expense_date)} · {paymentModeLabel(item.mode)} · {item.account}
              </AppText>
              {item.notes ? (
                <AppText variant="caption" color="tertiary" numberOfLines={1}>
                  {item.notes}
                </AppText>
              ) : null}
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Money value={item.amount} variant="callout" color="danger" />
              <Pressable
                hitSlop={10}
                onPress={() => {
                  setSelected(item);
                  setReason('');
                }}>
                <Trash2 size={16} color={colors.textTertiary} />
              </Pressable>
            </View>
          </View>
        )}
        ListEmptyComponent={
          loading ? (
            <View style={{ gap: spacing.sm }}>
              <Skeleton height={80} />
              <Skeleton height={80} />
            </View>
          ) : (
            <EmptyState
              icon={Receipt}
              title={search ? 'No matching expenses' : 'No expenses recorded'}
              message={
                search
                  ? 'Try another description or category.'
                  : 'Track transport, repairs, fuel and other business costs.'
              }
              actionLabel={!search ? 'Add expense' : undefined}
              onAction={!search ? () => router.push('/expenses/new') : undefined}
            />
          )
        }
      />

      <BottomSheet
        visible={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Void expense"
        subtitle={selected ? `${selected.description} · ₹${(selected.amount / 100).toFixed(2)}` : undefined}
        footer={
          <Button
            label="Void expense"
            variant="danger"
            fullWidth
            loading={saving}
            onPress={() => void voidSelected()}
          />
        }>
        <AppText variant="footnote" color="secondary">
          Voiding keeps the record for audit and posts a reversing ledger entry. The expense will
          no longer count towards reports.
        </AppText>
        <TextField
          label="Reason"
          value={reason}
          onChangeText={setReason}
          placeholder="Duplicate entry, paid by owner, correction"
          required
        />
      </BottomSheet>

      <View style={{ position: 'absolute', right: spacing.xl, bottom: spacing.xl }}>
        <Button
          label="Add expense"
          icon={Plus}
          onPress={() => router.push('/expenses/new')}
        />
      </View>
    </View>
  );
}

export function ExpensesHeaderButton() {
  return <HeaderButton icon={Plus} label="Add expense" onPress={() => router.push('/expenses/new')} />;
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
  },
});
