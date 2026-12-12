import { router, useLocalSearchParams } from 'expo-router';
import { CalendarDays, MapPin, Package, Plus, Search, Trash, UserRound } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DateField } from '@/components/ui/date-field';
import { EmptyState } from '@/components/ui/empty-state';
import { TextField } from '@/components/ui/input';
import { TotalsRow } from '@/components/ui/key-value';
import { ListGroup, ListRow, SectionHeader } from '@/components/ui/list';
import { Money } from '@/components/ui/money';
import { Screen } from '@/components/ui/screen';
import { SearchBar } from '@/components/ui/search-bar';
import { SelectField } from '@/components/ui/select-field';
import { getCustomerOptions } from '@/database/repositories/customer.repository';
import { listItems } from '@/database/repositories/item.repository';
import { createRental } from '@/database/repositories/rental.repository';
import { listSites } from '@/database/repositories/site.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { billingUnits, invoiceTotals, lineTotal as calculateLineTotal } from '@/services/calculations';
import { useAppStore } from '@/store/app';
import { toast } from '@/store/toast';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { addDaysIso, formatDate, todayIso } from '@/utils/dates';
import { successFeedback } from '@/utils/haptics';
import { BILLING_TYPES, PAYMENT_MODES, billingTypeShort } from '@/utils/labels';
import { paiseToInput, rupeesToPaise } from '@/utils/money';
import type { BillingType, Item, Site } from '@/types/models';

type Line = {
  item_id: string;
  item: Item;
  quantity: string;
  rate: string;
  billing_type: BillingType;
};

export default function NewRentalScreen() {
  const params = useLocalSearchParams<{ customerId?: string }>();
  const { colors } = useAppTheme();
  const settings = useAppStore((state) => state.settings);
  const { data } = useAsyncData(async () => {
    const [customers, items] = await Promise.all([getCustomerOptions(), listItems()]);
    return { customers, items: items.filter((item) => item.available_stock > 0) };
  });

  const defaultBilling = (settings.default_billing_type || 'daily') as BillingType;
  const defaultDays = Number.parseInt(settings.default_rental_days, 10) || 1;

  const [customerId, setCustomerId] = useState<string | null>(params.customerId ?? null);
  const [sites, setSites] = useState<Site[]>([]);
  const [siteId, setSiteId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState(todayIso());
  const [expectedReturn, setExpectedReturn] = useState(addDaysIso(defaultDays));
  const [billingType, setBillingType] = useState<BillingType>(defaultBilling);
  const [notes, setNotes] = useState('');
  const [advance, setAdvance] = useState('');
  const [advanceMode, setAdvanceMode] = useState(settings.default_advance_mode || 'cash');
  const [lines, setLines] = useState<Line[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    if (!customerId) {
      setSites([]);
      setSiteId(null);
      return;
    }
    listSites(customerId)
      .then((rows) => {
        if (active) setSites(rows);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [customerId]);

  const customerOptions = (data?.customers ?? []).map((customer) => ({
    value: customer.id,
    label: customer.name,
    description: customer.phone ?? undefined,
  }));

  const items = useMemo(() => data?.items ?? [], [data]);
  const filteredItems = useMemo(() => {
    const term = pickerSearch.trim().toLowerCase();
    if (!term) return items;
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(term) ||
        item.sku?.toLowerCase().includes(term) ||
        item.category_name?.toLowerCase().includes(term)
    );
  }, [items, pickerSearch]);

  const addItem = (item: Item) => {
    setLines((current) => {
      const existing = current.find((line) => line.item_id === item.id);
      if (existing) {
        return current.map((line) =>
          line.item_id === item.id
            ? { ...line, quantity: String(Math.min(item.available_stock, Number(line.quantity) + 1)) }
            : line
        );
      }
      return [
        ...current,
        {
          item_id: item.id,
          item,
          quantity: '1',
          rate: paiseToInput(item.rental_rate),
          billing_type: item.billing_type ?? defaultBilling,
        },
      ];
    });
    setPickerOpen(false);
    setPickerSearch('');
  };

  const updateLine = (itemId: string, patch: Partial<Line>) => {
    setLines((current) => current.map((line) => (line.item_id === itemId ? { ...line, ...patch } : line)));
  };

  const removeLine = (itemId: string) => {
    setLines((current) => current.filter((line) => line.item_id !== itemId));
  };

  const estimate = useMemo(() => {
    const subtotal = lines.reduce((sum, line) => {
      const units = billingUnits(startDate, expectedReturn, line.billing_type);
      return sum + calculateLineTotal(rupeesToPaise(line.rate), Number(line.quantity) || 0, units);
    }, 0);
    const taxRate = Math.max(0, Number.parseFloat(settings.tax_rate) || 0);
    const totals = invoiceTotals(subtotal, taxRate);
    return { subtotal, ...totals, taxRate };
  }, [expectedReturn, lines, settings.tax_rate, startDate]);

  const advancePaise = rupeesToPaise(advance);

  const submit = async () => {
    if (!customerId) {
      toast.error('Select a customer');
      return;
    }
    if (!lines.length) {
      toast.error('Add at least one item');
      return;
    }
    for (const line of lines) {
      const quantity = Number.parseInt(line.quantity, 10);
      if (!Number.isFinite(quantity) || quantity <= 0) {
        toast.error(`Enter a valid quantity for ${line.item.name}`);
        return;
      }
      if (quantity > line.item.available_stock) {
        toast.error(`Only ${line.item.available_stock} ${line.item.unit} of ${line.item.name} available`);
        return;
      }
      if (rupeesToPaise(line.rate) < 0) {
        toast.error(`Enter a valid rate for ${line.item.name}`);
        return;
      }
    }
    if (advancePaise > estimate.total) {
      toast.error('Advance cannot exceed the rental total');
      return;
    }
    setSaving(true);
    try {
      const rentalId = await createRental({
        customer_id: customerId,
        site_id: siteId,
        start_date: startDate,
        expected_return_date: expectedReturn || null,
        billing_type: billingType,
        notes: notes || null,
        advance_paid: advancePaise,
        advance_mode: advanceMode as never,
        items: lines.map((line) => ({
          item_id: line.item_id,
          quantity: Number.parseInt(line.quantity, 10),
          rate: rupeesToPaise(line.rate),
          billing_type: line.billing_type,
        })),
      });
      successFeedback();
      toast.success('Rental created', 'Stock has been issued and an invoice generated.');
      router.replace(`/rentals/${rentalId}`);
    } catch (error) {
      toast.error('Could not create rental', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Screen
        keyboardAvoiding
        footer={
          <Button
            label={estimate.total > 0 ? `Create rental · ₹${(estimate.total / 100).toFixed(2)}` : 'Create rental'}
            fullWidth
            size="lg"
            loading={saving}
            onPress={() => void submit()}
          />
        }>
        <View style={{ gap: spacing.lg }}>
          <AppText variant="footnote" weight="semibold" color="secondary">
            CUSTOMER & SITE
          </AppText>
          <SelectField
            label="Customer"
            required
            searchable
            icon={UserRound}
            value={customerId}
            onChange={(value) => {
              setCustomerId(value);
              setSiteId(null);
            }}
            options={customerOptions}
            placeholder="Select a customer"
            emptyLabel="Add a customer first."
          />
          <SelectField
            label="Site"
            icon={MapPin}
            value={siteId}
            onChange={setSiteId}
            disabled={!customerId}
            options={sites.map((site) => ({
              value: site.id,
              label: site.name,
              description: site.address ?? undefined,
            }))}
            placeholder={customerId ? 'No site / not specified' : 'Select a customer first'}
            emptyLabel="No sites for this customer yet."
          />
        </View>

        <View style={{ gap: spacing.lg }}>
          <AppText variant="footnote" weight="semibold" color="secondary">
            RENTAL PERIOD
          </AppText>
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <View style={{ flex: 1 }}>
              <DateField label="Start date" value={startDate} onChange={(value) => setStartDate(value ?? todayIso())} required />
            </View>
            <View style={{ flex: 1 }}>
              <DateField
                label="Expected return"
                value={expectedReturn}
                onChange={(value) => setExpectedReturn(value ?? '')}
                optional
                minimumDate={new Date(`${startDate}T00:00:00`)}
              />
            </View>
          </View>
          <SelectField
            label="Billing basis"
            value={billingType}
            onChange={(value) => setBillingType(value as BillingType)}
            options={BILLING_TYPES.map((type) => ({ value: type.value, label: type.label }))}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <CalendarDays size={15} color={colors.textTertiary} />
            <AppText variant="caption" color="secondary">
              {formatDate(startDate)} to {formatDate(expectedReturn)} ·{' '}
              {billingUnits(startDate, expectedReturn, billingType)} {billingTypeShort(billingType)}
              {billingUnits(startDate, expectedReturn, billingType) === 1 ? '' : 's'} billed
            </AppText>
          </View>
        </View>

        <View style={{ gap: spacing.md }}>
          <SectionHeader
            title="Items"
            action={
              <Pressable onPress={() => setPickerOpen(true)} hitSlop={8}>
                <AppText variant="caption" color="accent" weight="semibold">
                  Add item
                </AppText>
              </Pressable>
            }
          />
          {lines.length ? (
            lines.map((line) => {
              const units = billingUnits(startDate, expectedReturn, line.billing_type);
              const total = calculateLineTotal(rupeesToPaise(line.rate), Number(line.quantity) || 0, units);
              return (
                <Card key={line.item_id} variant="outlined" style={{ gap: spacing.md }}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <AppText variant="callout" weight="semibold">
                        {line.item.name}
                      </AppText>
                      <AppText variant="caption" color="secondary">
                        {line.item.available_stock} {line.item.unit} available · {units}{' '}
                        {billingTypeShort(line.billing_type)}
                        {units === 1 ? '' : 's'}
                      </AppText>
                    </View>
                    <Pressable hitSlop={10} onPress={() => removeLine(line.item_id)}>
                      <Trash size={17} color={colors.textTertiary} />
                    </Pressable>
                  </View>
                  <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'flex-end' }}>
                    <View style={{ flex: 0.8 }}>
                      <TextField
                        label="Qty"
                        value={line.quantity}
                        onChangeText={(value) => updateLine(line.item_id, { quantity: value })}
                        keyboardType="number-pad"
                        required
                      />
                    </View>
                    <View style={{ flex: 1.2 }}>
                      <TextField
                        label={`Rate / ${billingTypeShort(line.billing_type)}`}
                        value={line.rate}
                        onChangeText={(value) => updateLine(line.item_id, { rate: value })}
                        prefix="₹"
                        money
                        required
                      />
                    </View>
                    <View style={{ flex: 1.2 }}>
                      <SelectField
                        label="Billing"
                        value={line.billing_type}
                        onChange={(value) => updateLine(line.item_id, { billing_type: value as BillingType })}
                        options={BILLING_TYPES.map((type) => ({ value: type.value, label: type.label }))}
                      />
                    </View>
                  </View>
                  <View style={[styles.lineTotal, { borderTopColor: colors.divider }]}>
                    <AppText variant="caption" color="secondary">
                      Line total
                    </AppText>
                    <Money value={total} variant="callout" weight="semibold" />
                  </View>
                </Card>
              );
            })
          ) : (
            <Card variant="flat" style={{ gap: spacing.md, alignItems: 'center' }}>
              <View style={[styles.emptyIcon, { backgroundColor: colors.accentSoft }]}>
                <Package size={22} color={colors.accent} />
              </View>
              <View style={{ alignItems: 'center', gap: 2 }}>
                <AppText variant="callout" weight="medium">
                  No items added
                </AppText>
                <AppText variant="caption" color="secondary" align="center">
                  Add equipment to issue it and calculate the bill automatically.
                </AppText>
              </View>
              <Button label="Add item" icon={Plus} size="sm" variant="tinted" onPress={() => setPickerOpen(true)} />
            </Card>
          )}
        </View>

        <View style={{ gap: spacing.lg }}>
          <AppText variant="footnote" weight="semibold" color="secondary">
            ADVANCE (OPTIONAL)
          </AppText>
          <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'flex-end' }}>
            <View style={{ flex: 1 }}>
              <TextField
                label="Advance paid"
                value={advance}
                onChangeText={setAdvance}
                prefix="₹"
                money
                placeholder="0.00"
              />
            </View>
            <View style={{ flex: 1 }}>
              <SelectField
                label="Mode"
                value={advanceMode}
                onChange={setAdvanceMode}
                options={PAYMENT_MODES}
              />
            </View>
          </View>
          {advancePaise > 0 ? (
            <AppText variant="caption" color="secondary">
              An advance receipt is recorded and reflected against the invoice.
            </AppText>
          ) : null}
        </View>

        <View style={{ gap: spacing.lg }}>
          <AppText variant="footnote" weight="semibold" color="secondary">
            NOTES
          </AppText>
          <TextField
            value={notes}
            onChangeText={setNotes}
            placeholder="Loading instructions, transport, expected condition"
            multiline
            numberOfLines={3}
          />
        </View>

        <Card variant="outlined" style={{ gap: spacing.sm }}>
          <TotalsRow label="Subtotal" value={`₹${(estimate.subtotal / 100).toFixed(2)}`} />
          {estimate.taxRate > 0 ? (
            <TotalsRow
              label={`Tax (${estimate.taxRate}%)`}
              value={`₹${(estimate.tax / 100).toFixed(2)}`}
            />
          ) : null}
          <TotalsRow label="Total" value={`₹${(estimate.total / 100).toFixed(2)}`} emphasis />
          {advancePaise > 0 ? (
            <TotalsRow
              label="Balance after advance"
              value={`₹${((estimate.total - advancePaise) / 100).toFixed(2)}`}
            />
          ) : null}
        </Card>
      </Screen>

      <BottomSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Add item"
        subtitle="Items with available stock"
        footer={undefined}>
        <SearchBar
          value={pickerSearch}
          onChangeText={setPickerSearch}
          placeholder="Search items"
          autoFocus
        />
        {filteredItems.length ? (
          <ListGroup>
            {filteredItems.map((item) => (
              <ListRow
                key={item.id}
                title={item.name}
                subtitle={`${item.available_stock} ${item.unit} available · ${item.category_name ?? 'Uncategorised'}`}
                icon={Package}
                value={`₹${(item.rental_rate / 100).toFixed(0)}`}
                onPress={() => addItem(item)}
              />
            ))}
          </ListGroup>
        ) : (
          <EmptyState
            icon={Search}
            title="No items found"
            message={items.length ? 'Try another search.' : 'Add items and stock in Inventory first.'}
            compact
          />
        )}
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  lineTotal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.sm,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
