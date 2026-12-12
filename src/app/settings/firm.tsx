import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { Camera, ImagePlus, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';

import { FormTextArea, FormTextField } from '@/components/forms/form-fields';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FieldRow } from '@/components/ui/input';
import { Screen } from '@/components/ui/screen';
import { getFirm, saveFirm } from '@/database/repositories/firm.repository';
import { useAsyncData } from '@/hooks/use-async-data';
import { deleteStoredImage, pickImageFromLibrary } from '@/services/images';
import { useAppStore } from '@/store/app';
import { toast } from '@/store/toast';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { financialYear } from '@/utils/dates';
import { successFeedback } from '@/utils/haptics';
import { firmSchema, type FirmFormValues } from '@/validation/schemas';

export default function FirmSettingsScreen() {
  const { colors } = useAppTheme();
  const refreshFirm = useAppStore((state) => state.refreshFirm);
  const { data: firm } = useAsyncData(getFirm);
  const [logoUri, setLogoUri] = useState<string | null>(null);
  const [logoLoading, setLogoLoading] = useState(false);

  const { control, handleSubmit, reset, setValue, formState } = useForm<FirmFormValues>({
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

  useEffect(() => {
    if (!firm) return;
    setLogoUri(firm.logo_uri);
    reset({
      name: firm.name,
      owner_name: firm.owner_name ?? '',
      mobile: firm.mobile ?? '',
      whatsapp: firm.whatsapp ?? '',
      address: firm.address ?? '',
      city: firm.city ?? '',
      state: firm.state ?? '',
      pincode: firm.pincode ?? '',
      gst_number: firm.gst_number ?? '',
      email: firm.email ?? '',
      invoice_prefix: firm.invoice_prefix,
      financial_year: firm.financial_year ?? financialYear(),
      logo_uri: firm.logo_uri,
    });
  }, [firm, reset]);

  const chooseLogo = async () => {
    setLogoLoading(true);
    try {
      const uri = await pickImageFromLibrary('logo');
      if (uri) {
        setLogoUri(uri);
        setValue('logo_uri', uri, { shouldDirty: true });
      }
    } catch (error) {
      toast.error('Could not pick logo', error instanceof Error ? error.message : undefined);
    } finally {
      setLogoLoading(false);
    }
  };

  const removeLogo = async () => {
    const previous = logoUri;
    setLogoUri(null);
    setValue('logo_uri', null, { shouldDirty: true });
    await deleteStoredImage(previous);
  };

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
        gst_number: values.gst_number || null,
        email: values.email || null,
        invoice_prefix: values.invoice_prefix.toUpperCase(),
        financial_year: values.financial_year || null,
        logo_uri: values.logo_uri ?? null,
      });
      await refreshFirm();
      successFeedback();
      toast.success('Firm profile saved');
      router.back();
    } catch (error) {
      toast.error('Could not save firm', error instanceof Error ? error.message : undefined);
    }
  });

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
      <Card variant="outlined" style={{ alignItems: 'center', gap: spacing.md }}>
        {logoUri ? (
          <Image
            source={{ uri: logoUri }}
            style={{ width: 92, height: 92, borderRadius: radius.lg }}
            contentFit="contain"
          />
        ) : (
          <View
            style={[
              { width: 92, height: 92, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
              { backgroundColor: colors.cardSecondary },
            ]}>
            <ImagePlus size={26} color={colors.textTertiary} />
          </View>
        )}
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button
            label={logoUri ? 'Change logo' : 'Add logo'}
            icon={Camera}
            size="sm"
            variant="tinted"
            loading={logoLoading}
            onPress={() => void chooseLogo()}
          />
          {logoUri ? (
            <Button label="Remove" icon={Trash2} size="sm" variant="danger" onPress={() => void removeLogo()} />
          ) : null}
        </View>
        <AppText variant="caption" color="tertiary" align="center">
          Logo appears on invoice PDFs. It is stored on this device only.
        </AppText>
      </Card>

      <View style={{ gap: spacing.lg }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          BUSINESS DETAILS
        </AppText>
        <FormTextField control={control} name="name" label="Firm / business name" required autoCapitalize="words" />
        <FormTextField control={control} name="owner_name" label="Owner name" autoCapitalize="words" />
        <FieldRow>
          <View style={{ flex: 1 }}>
            <FormTextField control={control} name="mobile" label="Mobile" keyboardType="phone-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <FormTextField control={control} name="whatsapp" label="WhatsApp" keyboardType="phone-pad" />
          </View>
        </FieldRow>
        <FormTextArea control={control} name="address" label="Address" />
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
            <FormTextField control={control} name="pincode" label="PIN code" keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <FormTextField control={control} name="gst_number" label="GSTIN" autoCapitalize="characters" />
          </View>
        </FieldRow>
        <FormTextField
          control={control}
          name="email"
          label="Email"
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
              required
              autoCapitalize="characters"
              maxLength={8}
            />
          </View>
          <View style={{ flex: 1 }}>
            <FormTextField control={control} name="financial_year" label="Financial year" />
          </View>
        </FieldRow>
      </View>
    </Screen>
  );
}
