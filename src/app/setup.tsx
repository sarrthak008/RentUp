import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { Building, Check } from 'lucide-react-native';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { FormTextField } from '@/components/forms/form-fields';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { FieldRow } from '@/components/ui/input';
import { Screen } from '@/components/ui/screen';
import { saveFirm } from '@/database/repositories/firm.repository';
import { useAppStore } from '@/store/app';
import { toast } from '@/store/toast';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { financialYear } from '@/utils/dates';
import { successFeedback } from '@/utils/haptics';
import { firmSchema, type FirmFormValues } from '@/validation/schemas';

export default function SetupScreen() {
  const { colors } = useAppTheme();
  const refreshFirm = useAppStore((state) => state.refreshFirm);
  const { control, handleSubmit, formState } = useForm<FirmFormValues>({
    resolver: zodResolver(firmSchema),
    defaultValues: {
      name: '',
      owner_name: '',
      mobile: '',
      whatsapp: '',
      address: '',
      city: '',
      state: '',
      pincode: '',
      gst_number: '',
      email: '',
      invoice_prefix: 'INV',
      financial_year: financialYear(),
      logo_uri: null,
    },
    mode: 'onTouched',
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await saveFirm({
        name: values.name,
        owner_name: values.owner_name || null,
        mobile: values.mobile || null,
        whatsapp: values.whatsapp || null,
        address: values.address || null,
        city: values.city || null,
        state: values.state || null,
        pincode: values.pincode || null,
        logo_uri: values.logo_uri ?? null,
        gst_number: values.gst_number || null,
        email: values.email || null,
        invoice_prefix: values.invoice_prefix.toUpperCase(),
        financial_year: values.financial_year || null,
      });
      await refreshFirm();
      successFeedback();
      router.replace('/(tabs)');
    } catch (error) {
      toast.error('Could not save firm', error instanceof Error ? error.message : 'Please try again.');
    }
  });

  return (
    <Screen
      footer={
        <Button
          label="Start using RentUp"
          icon={Check}
          fullWidth
          size="lg"
          loading={formState.isSubmitting}
          onPress={() => void onSubmit()}
        />
      }>
      <View style={styles.hero}>
        <View style={[styles.logo, { backgroundColor: colors.accentSoft }]}>
          <Building size={34} color={colors.accent} strokeWidth={1.9} />
        </View>
        <View style={{ gap: 6 }}>
          <AppText variant="largeTitle" align="center">
            Set up your firm
          </AppText>
          <AppText variant="callout" color="secondary" align="center">
            This appears on invoices, receipts and reports. Everything stays on this device.
          </AppText>
        </View>
      </View>

      <View style={{ gap: spacing.lg }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          BUSINESS DETAILS
        </AppText>
        <FormTextField
          control={control}
          name="name"
          label="Firm / business name"
          placeholder="e.g. Sharma Equipment Rentals"
          required
          autoCapitalize="words"
        />
        <FormTextField
          control={control}
          name="owner_name"
          label="Owner name"
          placeholder="Your name"
          autoCapitalize="words"
        />
        <FieldRow>
          <View style={{ flex: 1 }}>
            <FormTextField
              control={control}
              name="mobile"
              label="Mobile"
              placeholder="98765 43210"
              keyboardType="phone-pad"
            />
          </View>
          <View style={{ flex: 1 }}>
            <FormTextField
              control={control}
              name="whatsapp"
              label="WhatsApp"
              placeholder="Same as mobile"
              keyboardType="phone-pad"
            />
          </View>
        </FieldRow>
        <FormTextField
          control={control}
          name="address"
          label="Address"
          placeholder="Street, area"
          multiline={false}
          autoCapitalize="sentences"
        />
        <FieldRow>
          <View style={{ flex: 1 }}>
            <FormTextField control={control} name="city" label="City" autoCapitalize="words" />
          </View>
          <View style={{ flex: 1 }}>
            <FormTextField control={control} name="state" label="State" autoCapitalize="words" />
          </View>
        </FieldRow>
        <FieldRow>
          <View style={{ flex: 1 }}>
            <FormTextField
              control={control}
              name="pincode"
              label="PIN code"
              keyboardType="number-pad"
            />
          </View>
          <View style={{ flex: 1 }}>
            <FormTextField
              control={control}
              name="gst_number"
              label="GSTIN"
              placeholder="Optional"
              autoCapitalize="characters"
            />
          </View>
        </FieldRow>
        <FormTextField
          control={control}
          name="email"
          label="Email"
          placeholder="Optional"
          keyboardType="email-address"
          autoCapitalize="none"
        />
      </View>

      <View style={{ gap: spacing.lg }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          DOCUMENT NUMBERING
        </AppText>
        <FieldRow>
          <View style={{ flex: 1 }}>
            <FormTextField
              control={control}
              name="invoice_prefix"
              label="Invoice prefix"
              placeholder="INV"
              required
              autoCapitalize="characters"
              maxLength={8}
            />
          </View>
          <View style={{ flex: 1 }}>
            <FormTextField
              control={control}
              name="financial_year"
              label="Financial year"
              placeholder="2026-27"
            />
          </View>
        </FieldRow>
        <View style={[styles.note, { backgroundColor: colors.cardSecondary }]}>
          <AppText variant="caption" color="secondary">
            Invoices will use a sequence like INV-2026-001. You can change the prefix later in
            settings.
          </AppText>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    gap: spacing.lg,
    paddingTop: spacing['2xl'],
    paddingBottom: spacing.sm,
  },
  logo: {
    width: 76,
    height: 76,
    borderRadius: radius['2xl'],
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: {
    borderRadius: radius.md,
    padding: spacing.md,
  },
});
