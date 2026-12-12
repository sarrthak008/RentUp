import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { Users } from 'lucide-react-native';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';

import { FormTextArea, FormTextField } from '@/components/forms/form-fields';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { FieldRow } from '@/components/ui/input';
import { Screen } from '@/components/ui/screen';
import { getCustomer, updateCustomer } from '@/database/repositories/customer.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { toast } from '@/store/toast';
import { spacing } from '@/theme';
import { successFeedback } from '@/utils/haptics';
import { customerSchema, type CustomerFormValues } from '@/validation/schemas';

export default function EditCustomerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, loading } = useAsyncData(() => getCustomer(id));

  const { control, handleSubmit, reset, formState } = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      name: '',
      phone: '',
      whatsapp: '',
      address: '',
      company_name: '',
      gst_number: '',
      notes: '',
    },
    mode: 'onTouched',
  });

  useEffect(() => {
    if (!data) return;
    reset({
      name: data.name,
      phone: data.phone ?? '',
      whatsapp: data.whatsapp ?? '',
      address: data.address ?? '',
      company_name: data.company_name ?? '',
      gst_number: data.gst_number ?? '',
      notes: data.notes ?? '',
    });
  }, [data, reset]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      await updateCustomer(id, {
        name: values.name,
        phone: values.phone || null,
        whatsapp: values.whatsapp || null,
        address: values.address || null,
        company_name: values.company_name || null,
        gst_number: values.gst_number || null,
        notes: values.notes || null,
      });
      successFeedback();
      toast.success('Customer updated');
      router.back();
    } catch (error) {
      toast.error('Could not update customer', error instanceof Error ? error.message : undefined);
    }
  });

  if (!data && !loading) {
    return <EmptyState icon={Users} title="Customer not found" message="They may have been removed." />;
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
        <FormTextField control={control} name="name" label="Customer name" required autoCapitalize="words" />
        <FieldRow>
          <View style={{ flex: 1 }}>
            <FormTextField control={control} name="phone" label="Phone" keyboardType="phone-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <FormTextField control={control} name="whatsapp" label="WhatsApp" keyboardType="phone-pad" />
          </View>
        </FieldRow>
        <FormTextField control={control} name="company_name" label="Company" autoCapitalize="words" />
        <FormTextField
          control={control}
          name="gst_number"
          label="GSTIN"
          autoCapitalize="characters"
        />
        <FormTextArea control={control} name="address" label="Billing address" />
        <FormTextArea control={control} name="notes" label="Notes" />
      </View>

      <View style={{ gap: spacing.sm }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          ARCHIVE
        </AppText>
        <AppText variant="caption" color="secondary">
          Use the archive action on the customer profile to hide them from new rentals without
          deleting their history.
        </AppText>
      </View>
    </Screen>
  );
}
