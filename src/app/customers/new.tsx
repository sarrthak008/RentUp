import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { Contact } from 'lucide-react-native';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';

import { FormTextArea, FormTextField } from '@/components/forms/form-fields';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { FieldRow } from '@/components/ui/input';
import { Screen } from '@/components/ui/screen';
import { createCustomer } from '@/database/repositories/customer.repository';
import { pickContactForCustomer } from '@/services/contacts';
import { toast } from '@/store/toast';
import { spacing } from '@/theme';
import { successFeedback } from '@/utils/haptics';
import { customerSchema, type CustomerFormValues } from '@/validation/schemas';

export default function NewCustomerScreen() {
  const { control, handleSubmit, setValue, formState } = useForm<CustomerFormValues>({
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

  const importContact = async () => {
    try {
      const contact = await pickContactForCustomer();
      if (!contact) return;
      setValue('name', contact.name, { shouldValidate: true });
      if (contact.phone) {
        setValue('phone', contact.phone, { shouldValidate: true });
        setValue('whatsapp', contact.phone, { shouldValidate: true });
      }
      if (contact.company) setValue('company_name', contact.company);
      toast.success('Contact imported');
    } catch (error) {
      toast.error('Could not import contact', error instanceof Error ? error.message : undefined);
    }
  };

  const onSubmit = handleSubmit(async (values) => {
    try {
      await createCustomer({
        name: values.name,
        phone: values.phone || null,
        whatsapp: values.whatsapp || values.phone || null,
        address: values.address || null,
        company_name: values.company_name || null,
        gst_number: values.gst_number || null,
        notes: values.notes || null,
      });
      successFeedback();
      toast.success('Customer added');
      router.back();
    } catch (error) {
      toast.error('Could not add customer', error instanceof Error ? error.message : undefined);
    }
  });

  return (
    <Screen
      keyboardAvoiding
      footer={
        <Button
          label="Save customer"
          fullWidth
          size="lg"
          loading={formState.isSubmitting}
          onPress={() => void onSubmit()}
        />
      }>
      <Button
        label="Import from contacts"
        icon={Contact}
        variant="tinted"
        onPress={() => void importContact()}
      />

      <View style={{ gap: spacing.lg }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          CONTACT
        </AppText>
        <FormTextField
          control={control}
          name="name"
          label="Customer name"
          placeholder="Full name"
          required
          autoCapitalize="words"
        />
        <FieldRow>
          <View style={{ flex: 1 }}>
            <FormTextField
              control={control}
              name="phone"
              label="Phone"
              placeholder="98765 43210"
              keyboardType="phone-pad"
            />
          </View>
          <View style={{ flex: 1 }}>
            <FormTextField
              control={control}
              name="whatsapp"
              label="WhatsApp"
              placeholder="Same as phone"
              keyboardType="phone-pad"
            />
          </View>
        </FieldRow>
        <FormTextField
          control={control}
          name="company_name"
          label="Company"
          placeholder="Optional"
          autoCapitalize="words"
        />
        <FormTextField
          control={control}
          name="gst_number"
          label="GSTIN"
          placeholder="Optional"
          autoCapitalize="characters"
        />
        <FormTextArea
          control={control}
          name="address"
          label="Billing address"
          placeholder="Street, city, state"
        />
        <FormTextArea
          control={control}
          name="notes"
          label="Notes"
          placeholder="Site instructions, credit terms, etc."
        />
      </View>

      <View style={{ gap: spacing.sm }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          TIP
        </AppText>
        <AppText variant="caption" color="secondary">
          Sites can be added from the customer profile after saving. Each rental can be assigned to
          a site for clearer records.
        </AppText>
      </View>
    </Screen>
  );
}
