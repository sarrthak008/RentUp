import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';

import { FormSelectField, FormTextArea, FormTextField } from '@/components/forms/form-fields';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { FieldRow } from '@/components/ui/input';
import { Screen } from '@/components/ui/screen';
import { listCategories } from '@/database/repositories/category.repository';
import { getItem, updateItem } from '@/database/repositories/item.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { toast } from '@/store/toast';
import { spacing } from '@/theme';
import { successFeedback } from '@/utils/haptics';
import { BILLING_TYPES } from '@/utils/labels';
import { paiseToInput, rupeesToPaise } from '@/utils/money';
import { itemSchema, type ItemFormInput, type ItemFormValues } from '@/validation/schemas';
import { Boxes } from 'lucide-react-native';

export default function EditItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading } = useAsyncData(async () => {
    const [item, categories] = await Promise.all([getItem(id), listCategories()]);
    return { item, categories };
  });

  const { control, handleSubmit, reset, formState } = useForm<ItemFormInput, unknown, ItemFormValues>({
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
      billing_type: 'daily',
      min_stock_alert: 0,
      opening_stock: 0,
      unit_cost: '',
    },
    mode: 'onTouched',
  });

  useEffect(() => {
    const item = data?.item;
    if (!item) return;
    reset({
      name: item.name,
      sku: item.sku ?? '',
      category_id: item.category_id,
      description: item.description ?? '',
      unit: item.unit,
      tracking_type: item.tracking_type,
      total_stock: item.total_stock,
      rental_rate: paiseToInput(item.rental_rate),
      billing_type: item.billing_type,
      min_stock_alert: item.min_stock_alert,
      opening_stock: 0,
      unit_cost: '',
    });
  }, [data?.item, reset]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      await updateItem(id, {
        name: values.name,
        sku: values.sku || null,
        category_id: values.category_id || null,
        description: values.description || null,
        unit: values.unit,
        tracking_type: values.tracking_type,
        rental_rate: rupeesToPaise(values.rental_rate),
        billing_type: values.billing_type,
        min_stock_alert: values.min_stock_alert,
      });
      successFeedback();
      toast.success('Item updated');
      router.back();
    } catch (error) {
      toast.error('Could not update item', error instanceof Error ? error.message : undefined);
    }
  });

  if (!data?.item && !loading) {
    return <EmptyState icon={Boxes} title="Item not found" message="It may have been deleted." />;
  }

  return (
    <Screen
      keyboardAvoiding
      footer={
        <Button
          label="Save changes"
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
        <FormTextField control={control} name="name" label="Item name" required autoCapitalize="sentences" />
        <FieldRow>
          <View style={{ flex: 1 }}>
            <FormTextField control={control} name="sku" label="SKU / code" placeholder="Optional" />
          </View>
          <View style={{ flex: 1 }}>
            <FormTextField control={control} name="unit" label="Unit" required />
          </View>
        </FieldRow>
        <FormSelectField
          control={control}
          name="category_id"
          label="Category"
          placeholder="Uncategorised"
          options={(data?.categories ?? []).map((category) => ({
            value: category.id,
            label: category.name,
          }))}
        />
        <FormTextArea control={control} name="description" label="Description" />
      </View>

      <View style={{ gap: spacing.lg }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          RATE & STOCK RULES
        </AppText>
        <FieldRow>
          <View style={{ flex: 1 }}>
            <FormTextField
              control={control}
              name="rental_rate"
              label="Rental rate"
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
        <FormTextField
          control={control}
          name="min_stock_alert"
          label="Low stock alert at"
          keyboardType="number-pad"
        />
        <FormTextField
          control={control}
          name="total_stock"
          label="Total stock (reference)"
          keyboardType="number-pad"
          disabled
          hint="Use Add stock or Adjust stock on the item screen to change counts."
        />
      </View>
    </Screen>
  );
}
