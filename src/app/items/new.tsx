import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';

import { FormSelectField, FormTextArea, FormTextField } from '@/components/forms/form-fields';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { FieldRow } from '@/components/ui/input';
import { Screen } from '@/components/ui/screen';
import { listCategories } from '@/database/repositories/category.repository';
import { createItem } from '@/database/repositories/item.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { useAppStore } from '@/store/app';
import { toast } from '@/store/toast';
import { spacing } from '@/theme';
import { successFeedback } from '@/utils/haptics';
import { BILLING_TYPES } from '@/utils/labels';
import { rupeesToPaise } from '@/utils/money';
import { itemSchema, type ItemFormInput, type ItemFormValues } from '@/validation/schemas';

export default function NewItemScreen() {
  const settings = useAppStore((state) => state.settings);
  const { data: categories } = useAsyncData(() => listCategories());
  const defaultBilling = (settings.default_billing_type || 'daily') as ItemFormValues['billing_type'];

  const { control, handleSubmit, formState } = useForm<ItemFormInput, unknown, ItemFormValues>({
    resolver: zodResolver(itemSchema),
    defaultValues: {
      name: '',
      sku: '',
      category_id: null,
      description: '',
      unit: 'pcs',
      tracking_type: 'quantity',
      total_stock: 0,
      rental_rate: '',
      billing_type: defaultBilling,
      min_stock_alert: 1,
      opening_stock: 0,
      unit_cost: '',
    },
    mode: 'onTouched',
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await createItem({
        name: values.name,
        sku: values.sku || null,
        category_id: values.category_id || null,
        description: values.description || null,
        unit: values.unit,
        tracking_type: values.tracking_type,
        rental_rate: rupeesToPaise(values.rental_rate),
        billing_type: values.billing_type,
        min_stock_alert: values.min_stock_alert,
        opening_stock: values.opening_stock ?? 0,
        unit_cost: values.unit_cost ? rupeesToPaise(values.unit_cost) : null,
      });
      successFeedback();
      toast.success('Item added', 'You can now add stock and rent it out.');
      router.back();
    } catch (error) {
      toast.error('Could not add item', error instanceof Error ? error.message : 'Please try again.');
    }
  });

  return (
    <Screen
      keyboardAvoiding
      footer={
        <Button
          label="Save item"
          fullWidth
          size="lg"
          loading={formState.isSubmitting}
          onPress={() => void onSubmit()}
        />
      }>
      <View style={{ gap: spacing.lg }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          ITEM DETAILS
        </AppText>
        <FormTextField
          control={control}
          name="name"
          label="Item name"
          placeholder="e.g. Scaffolding pipe 10ft"
          required
          autoCapitalize="sentences"
        />
        <FieldRow>
          <View style={{ flex: 1 }}>
            <FormTextField control={control} name="sku" label="SKU / code" placeholder="Optional" />
          </View>
          <View style={{ flex: 1 }}>
            <FormTextField
              control={control}
              name="unit"
              label="Unit"
              placeholder="pcs, set, day"
              required
            />
          </View>
        </FieldRow>
        <FormSelectField
          control={control}
          name="category_id"
          label="Category"
          placeholder="Uncategorised"
          options={(categories ?? []).map((category) => ({
            value: category.id,
            label: category.name,
            description: `${category.item_count ?? 0} items`,
          }))}
          emptyLabel="Create a category first from Inventory → Categories."
        />
        <FormTextArea
          control={control}
          name="description"
          label="Description"
          placeholder="Condition, size or notes"
        />
      </View>

      <View style={{ gap: spacing.lg }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          RATE & BILLING
        </AppText>
        <FieldRow>
          <View style={{ flex: 1 }}>
            <FormTextField
              control={control}
              name="rental_rate"
              label="Rental rate"
              placeholder="0.00"
              prefix="₹"
              money
              required
            />
          </View>
          <View style={{ flex: 1 }}>
            <FormSelectField
              control={control}
              name="billing_type"
              label="Billing"
              options={BILLING_TYPES.map((type) => ({ value: type.value, label: type.label }))}
            />
          </View>
        </FieldRow>
        <FormSelectField
          control={control}
          name="tracking_type"
          label="Tracking"
          options={[
            { value: 'quantity', label: 'Quantity based', description: 'Track units in stock' },
            {
              value: 'machine',
              label: 'Machine based',
              description: 'Linked to a machine and hour meter',
            },
          ]}
        />
      </View>

      <View style={{ gap: spacing.lg }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          STOCK
        </AppText>
        <FieldRow>
          <View style={{ flex: 1 }}>
            <FormTextField
              control={control}
              name="opening_stock"
              label="Opening stock"
              keyboardType="number-pad"
            />
          </View>
          <View style={{ flex: 1 }}>
            <FormTextField
              control={control}
              name="min_stock_alert"
              label="Low stock alert at"
              keyboardType="number-pad"
            />
          </View>
        </FieldRow>
        <FormTextField
          control={control}
          name="unit_cost"
          label="Purchase cost per unit"
          placeholder="Optional"
          prefix="₹"
          money
          hint="Used for reference only. RentUp tracks rental income separately."
        />
      </View>
    </Screen>
  );
}
