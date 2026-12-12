import { router, Stack, useLocalSearchParams } from 'expo-router';
import {
  ArchiveRestore,
  Boxes,
  History,
  PackagePlus,
  Pencil,
  SlidersHorizontal,
  TriangleAlert,
} from 'lucide-react-native';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Badge } from '@/components/ui/badge';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { HeaderButton } from '@/components/ui/header-button';
import { TextField } from '@/components/ui/input';
import { ListGroup, ListRow, SectionHeader } from '@/components/ui/list';
import { Money } from '@/components/ui/money';
import { Screen } from '@/components/ui/screen';
import {
  addStock,
  adjustStock,
  getItem,
  getItemStockHistory,
  setItemArchived,
} from '@/database/repositories/item.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { toast } from '@/store/toast';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { formatDateTime } from '@/utils/dates';
import { successFeedback } from '@/utils/haptics';
import { billingTypeShort } from '@/utils/labels';
import { formatNumber, rupeesToPaise } from '@/utils/money';
import type { StockTransaction } from '@/types/models';

const movementLabel: Record<StockTransaction['type'], string> = {
  opening_stock: 'Opening stock',
  purchase: 'Stock added',
  rental_issue: 'Rented out',
  rental_return: 'Returned',
  damage: 'Damaged',
  missing: 'Missing',
  adjustment: 'Adjustment',
};

export default function ItemDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const { data, refresh, loading } = useAsyncData(async () => {
    const [item, history] = await Promise.all([getItem(id), getItemStockHistory(id)]);
    return { item, history };
  });

  const [stockOpen, setStockOpen] = useState(false);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [quantity, setQuantity] = useState('');
  const [unitCost, setUnitCost] = useState('');
  const [notes, setNotes] = useState('');
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const item = data?.item ?? null;
  const history = data?.history ?? [];

  const resetStock = () => {
    setQuantity('');
    setUnitCost('');
    setNotes('');
  };

  const submitStock = async () => {
    const parsed = Number.parseInt(quantity, 10);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      toast.error('Enter a valid quantity');
      return;
    }
    setSaving(true);
    try {
      await addStock(id, parsed, unitCost ? rupeesToPaise(unitCost) : null, notes);
      successFeedback();
      toast.success('Stock added');
      setStockOpen(false);
      resetStock();
      await refresh();
    } catch (error) {
      toast.error('Could not add stock', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const submitAdjust = async () => {
    const parsed = Number.parseInt(delta, 10);
    if (!Number.isFinite(parsed) || parsed === 0) {
      toast.error('Enter a non-zero adjustment');
      return;
    }
    if (!reason.trim()) {
      toast.error('Add a reason for the adjustment');
      return;
    }
    setSaving(true);
    try {
      await adjustStock(id, parsed, reason.trim());
      successFeedback();
      toast.success('Stock adjusted');
      setAdjustOpen(false);
      setDelta('');
      setReason('');
      await refresh();
    } catch (error) {
      toast.error('Could not adjust stock', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const toggleArchive = () => {
    if (!item) return;
    const archive = !item.archived;
    Alert.alert(
      archive ? 'Archive item?' : 'Restore item?',
      archive
        ? 'Archived items cannot be rented. You can restore them later.'
        : 'This item will be available for rentals again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: archive ? 'Archive' : 'Restore',
          style: archive ? 'destructive' : 'default',
          onPress: async () => {
            try {
              await setItemArchived(item.id, archive);
              toast.success(archive ? 'Item archived' : 'Item restored');
              await refresh();
            } catch (error) {
              toast.error('Could not update item', error instanceof Error ? error.message : undefined);
            }
          },
        },
      ]
    );
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: item?.name ?? 'Item',
          headerRight: item
            ? () => (
                <HeaderButton
                  icon={Pencil}
                  label="Edit item"
                  onPress={() => router.push(`/items/${item.id}/edit`)}
                />
              )
            : undefined,
        }}
      />
      <Screen>
        {!item && !loading ? (
          <EmptyState icon={Boxes} title="Item not found" message="It may have been deleted." />
        ) : item ? (
          <>
            <Card style={{ gap: spacing.md }}>
              <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
                {item.category_name ? <Badge label={item.category_name} tone="accent" /> : null}
                <Badge
                  label={item.archived ? 'Archived' : 'Active'}
                  tone={item.archived ? 'neutral' : 'success'}
                  dot
                />
                {item.available_stock === 0 ? <Badge label="Out of stock" tone="danger" dot /> : null}
              </View>
              <View style={{ gap: 4 }}>
                <AppText variant="title1">{item.name}</AppText>
                <AppText variant="callout" color="secondary">
                  {item.sku ? `SKU ${item.sku} · ` : ''}
                  {billingTypeShort(item.billing_type) === 'hour'
                    ? 'Hourly'
                    : `Per ${billingTypeShort(item.billing_type)}`}
                </AppText>
                {item.description ? (
                  <AppText variant="callout" color="secondary">
                    {item.description}
                  </AppText>
                ) : null}
              </View>
              <View style={[styles.rateRow, { borderTopColor: colors.divider }]}>
                <View>
                  <AppText variant="caption" color="secondary">
                    Rental rate
                  </AppText>
                  <Money value={item.rental_rate} variant="title2" weight="bold" color="accent" />
                </View>
                <Button
                  label="Add stock"
                  icon={PackagePlus}
                  size="sm"
                  onPress={() => setStockOpen(true)}
                />
              </View>
            </Card>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader
                title="Stock position"
                action={
                  <AppText
                    variant="caption"
                    color="accent"
                    onPress={() => setAdjustOpen(true)}>
                    Adjust
                  </AppText>
                }
              />
              <View style={styles.stockGrid}>
                {[
                  { label: 'Total', value: item.total_stock, color: colors.text },
                  { label: 'Available', value: item.available_stock, color: colors.success },
                  { label: 'Rented', value: item.rented_stock, color: colors.accent },
                  { label: 'Damaged', value: item.damaged_stock, color: colors.warning },
                  { label: 'Missing', value: item.missing_stock, color: colors.danger },
                ].map((cell) => (
                  <View
                    key={cell.label}
                    style={[
                      styles.stockCell,
                      { backgroundColor: colors.card, borderColor: colors.border },
                    ]}>
                    <AppText variant="title3" style={{ color: cell.color }} tabular>
                      {formatNumber(cell.value)}
                    </AppText>
                    <AppText variant="caption" color="secondary">
                      {cell.label}
                    </AppText>
                  </View>
                ))}
              </View>
              {item.min_stock_alert > 0 && item.available_stock <= item.min_stock_alert ? (
                <View style={[styles.warning, { backgroundColor: colors.warningSoft }]}>
                  <TriangleAlert size={16} color={colors.warning} />
                  <AppText variant="footnote" color="secondary" style={{ flex: 1 }}>
                    Low stock: alert is set at {item.min_stock_alert} {item.unit}.
                  </AppText>
                </View>
              ) : null}
            </View>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Actions" />
              <ListGroup>
                <ListRow
                  title="Add stock"
                  subtitle="Record a purchase or new units"
                  icon={PackagePlus}
                  onPress={() => setStockOpen(true)}
                />
                <ListRow
                  title="Adjust stock"
                  subtitle="Correct counts with a reason"
                  icon={SlidersHorizontal}
                  onPress={() => setAdjustOpen(true)}
                />
                <ListRow
                  title={item.archived ? 'Restore item' : 'Archive item'}
                  subtitle={item.archived ? 'Make it available again' : 'Hide it from new rentals'}
                  icon={ArchiveRestore}
                  destructive={!item.archived}
                  onPress={toggleArchive}
                />
              </ListGroup>
            </View>

            <View style={{ gap: spacing.sm }}>
              <SectionHeader title="Stock history" />
              {history.length ? (
                <ListGroup>
                  {history.map((entry) => (
                    <ListRow
                      key={entry.id}
                      title={movementLabel[entry.type]}
                      subtitle={`${formatDateTime(entry.created_at)}${entry.notes ? ` · ${entry.notes}` : ''}`}
                      icon={History}
                      value={`${entry.type === 'rental_issue' ? '-' : entry.type === 'adjustment' ? '' : '+'}${entry.quantity}`}
                      showChevron={false}
                    />
                  ))}
                </ListGroup>
              ) : (
                <EmptyState
                  icon={History}
                  title="No stock movements"
                  message="Purchases, rentals and returns will be logged here."
                  compact
                />
              )}
            </View>
          </>
        ) : null}
      </Screen>

      <BottomSheet
        visible={stockOpen}
        onClose={() => setStockOpen(false)}
        title="Add stock"
        subtitle={item ? `${item.name} · ${item.available_stock} available` : undefined}
        footer={
          <Button
            label="Add stock"
            fullWidth
            loading={saving}
            onPress={() => void submitStock()}
          />
        }>
        <TextField
          label="Quantity"
          value={quantity}
          onChangeText={setQuantity}
          keyboardType="number-pad"
          placeholder="0"
          required
        />
        <TextField
          label="Unit cost"
          value={unitCost}
          onChangeText={setUnitCost}
          money
          prefix="₹"
          placeholder="Optional"
        />
        <TextField
          label="Notes"
          value={notes}
          onChangeText={setNotes}
          placeholder="Supplier, invoice or condition"
        />
      </BottomSheet>

      <BottomSheet
        visible={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        title="Adjust stock"
        subtitle="Use a negative number to remove stock"
        footer={
          <Button
            label="Apply adjustment"
            fullWidth
            loading={saving}
            onPress={() => void submitAdjust()}
          />
        }>
        <TextField
          label="Adjustment"
          value={delta}
          onChangeText={setDelta}
          keyboardType="numbers-and-punctuation"
          placeholder="e.g. -2 or 5"
          required
        />
        <TextField
          label="Reason"
          value={reason}
          onChangeText={setReason}
          placeholder="Damaged in storage, recount, write-off"
          required
        />
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  rateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  stockGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  stockCell: {
    width: '31%',
    minWidth: 96,
    flexGrow: 1,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.md,
    gap: 2,
  },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
  },
});
