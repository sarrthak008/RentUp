import { router, useLocalSearchParams } from 'expo-router';
import { CircleAlert, RotateCcw, TriangleAlert } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DateField } from '@/components/ui/date-field';
import { EmptyState } from '@/components/ui/empty-state';
import { TextField } from '@/components/ui/input';
import { Screen } from '@/components/ui/screen';
import { getRentalDetail, recordReturn } from '@/database/repositories/rental.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { toast } from '@/store/toast';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { todayIso } from '@/utils/dates';
import { successFeedback } from '@/utils/haptics';
import type { RentalItem } from '@/types/models';

type Draft = { returned: string; damaged: string; missing: string };

function remainingOf(item: RentalItem): number {
  return (
    item.quantity - item.returned_quantity - item.damaged_quantity - item.missing_quantity
  );
}

export default function RecordReturnScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const { data, loading } = useAsyncData(() => getRentalDetail(id));
  const [date, setDate] = useState(todayIso());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<Record<string, Draft>>({});

  const openItems = useMemo(
    () => (data?.items ?? []).filter((item) => remainingOf(item) > 0),
    [data?.items]
  );

  const valueFor = (item: RentalItem, field: keyof Draft): string =>
    draft[item.id]?.[field] ?? '';

  const setField = (item: RentalItem, field: keyof Draft, value: string) => {
    setDraft((current) => ({
      ...current,
      [item.id]: {
        returned: current[item.id]?.returned ?? '',
        damaged: current[item.id]?.damaged ?? '',
        missing: current[item.id]?.missing ?? '',
        [field]: value.replace(/[^0-9]/g, ''),
      },
    }));
  };

  const fillAll = (item: RentalItem) => {
    setDraft((current) => ({
      ...current,
      [item.id]: {
        returned: String(remainingOf(item)),
        damaged: '',
        missing: '',
      },
    }));
  };

  const submit = async () => {
    if (!data) return;
    const lines: { rental_item_id: string; returned: number; damaged: number; missing: number }[] = [];
    for (const item of openItems) {
      const returned = Number.parseInt(valueFor(item, 'returned'), 10) || 0;
      const damaged = Number.parseInt(valueFor(item, 'damaged'), 10) || 0;
      const missing = Number.parseInt(valueFor(item, 'missing'), 10) || 0;
      const total = returned + damaged + missing;
      if (total === 0) continue;
      const remaining = remainingOf(item);
      if (total > remaining) {
        toast.error(
          `${item.item_name}: you entered ${total} but only ${remaining} ${
            remaining === 1 ? 'unit is' : 'units are'
          } still out.`
        );
        return;
      }
      lines.push({
        rental_item_id: item.id,
        returned,
        damaged,
        missing,
      });
    }
    if (!lines.length) {
      toast.error('Enter the quantity being returned');
      return;
    }
    setSaving(true);
    try {
      await recordReturn(data.rental.id, date, lines, notes);
      successFeedback();
      toast.success('Return recorded', 'Stock has been updated.');
      router.back();
    } catch (error) {
      toast.error('Could not record return', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  if (!data && !loading) {
    return (
      <EmptyState
        icon={CircleAlert}
        title="Rental not found"
        message="It may have been cancelled or removed."
      />
    );
  }

  return (
    <Screen
      keyboardAvoiding
      footer={
        <Button
          label="Record return"
          icon={RotateCcw}
          fullWidth
          size="lg"
          loading={saving}
          onPress={() => void submit()}
        />
      }>
      <Card variant="outlined" style={{ gap: spacing.md }}>
        <AppText variant="title3">{data?.rental.rental_number}</AppText>
        <AppText variant="footnote" color="secondary">
          {data?.customer.name}
        </AppText>
        <DateField
          label="Return date"
          value={date}
          onChange={(value) => setDate(value ?? todayIso())}
          required
        />
        <TextField
          label="Notes"
          value={notes}
          onChangeText={setNotes}
          placeholder="Condition on return, transport, damage details"
          multiline
          numberOfLines={3}
        />
      </Card>

      <View style={{ gap: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <TriangleAlert size={16} color={colors.warning} />
          <AppText variant="footnote" color="secondary" style={{ flex: 1 }}>
            Enter quantities for each item. Anything left at zero stays out on rent.
          </AppText>
        </View>

        {openItems.length ? (
          openItems.map((item) => {
            const remaining = remainingOf(item);
            return (
              <Card key={item.id} variant="outlined" style={{ gap: spacing.md }}>
                <View style={styles.itemHeader}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <AppText variant="callout" weight="semibold">
                      {item.item_name}
                    </AppText>
                    <AppText variant="caption" color="secondary">
                      {remaining} of {item.quantity} {item.unit} still out
                    </AppText>
                  </View>
                  <Button
                    label="Return all"
                    size="sm"
                    variant="tinted"
                    onPress={() => fillAll(item)}
                  />
                </View>
                <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <TextField
                      label="Returned"
                      value={valueFor(item, 'returned')}
                      onChangeText={(value) => setField(item, 'returned', value)}
                      keyboardType="number-pad"
                      placeholder="0"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <TextField
                      label="Damaged"
                      value={valueFor(item, 'damaged')}
                      onChangeText={(value) => setField(item, 'damaged', value)}
                      keyboardType="number-pad"
                      placeholder="0"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <TextField
                      label="Missing"
                      value={valueFor(item, 'missing')}
                      onChangeText={(value) => setField(item, 'missing', value)}
                      keyboardType="number-pad"
                      placeholder="0"
                    />
                  </View>
                </View>
                <View style={[styles.hint, { backgroundColor: colors.cardSecondary }]}>
                  <AppText variant="caption" color="secondary">
                    Damaged and missing units are removed from available stock. They are not
                    automatically charged — add an expense or adjust the invoice if needed.
                  </AppText>
                </View>
              </Card>
            );
          })
        ) : (
          <EmptyState
            icon={RotateCcw}
            title="Everything is returned"
            message="There is no equipment left out on this rental."
            compact
          />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  hint: {
    borderRadius: radius.sm,
    padding: spacing.md,
  },
});
