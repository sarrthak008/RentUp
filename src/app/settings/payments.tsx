import { router } from 'expo-router';
import { Image } from 'expo-image';
import { QrCode, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { TextField } from '@/components/ui/input';
import { Screen } from '@/components/ui/screen';
import { setSettings } from '@/database/repositories/settings.repository';
import { deleteStoredImage, pickImageFromLibrary } from '@/services/images';
import { useAppStore } from '@/store/app';
import { toast } from '@/store/toast';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { successFeedback } from '@/utils/haptics';

export default function PaymentSettingsScreen() {
  const { colors } = useAppTheme();
  const settings = useAppStore((state) => state.settings);
  const refreshSettings = useAppStore((state) => state.refreshSettings);
  const [upiId, setUpiId] = useState(settings.upi_id || '');
  const [bankDetails, setBankDetails] = useState(settings.bank_details || '');
  const [qrUri, setQrUri] = useState<string | null>(settings.upi_qr_uri || null);
  const [saving, setSaving] = useState(false);

  const pickQr = async () => {
    try {
      const uri = await pickImageFromLibrary('upi-qr');
      if (uri) {
        if (qrUri) await deleteStoredImage(qrUri);
        setQrUri(uri);
      }
    } catch (error) {
      toast.error('Could not add QR image', error instanceof Error ? error.message : undefined);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      await setSettings({
        upi_id: upiId.trim(),
        bank_details: bankDetails.trim(),
        upi_qr_uri: qrUri ?? '',
      });
      await refreshSettings();
      successFeedback();
      toast.success('Payment details saved');
      router.back();
    } catch (error) {
      toast.error('Could not save payment details', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      keyboardAvoiding
      footer={
        <Button label="Save details" fullWidth size="lg" loading={saving} onPress={() => void save()} />
      }>
      <Card variant="outlined" style={{ gap: spacing.lg }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          PAYMENT DETAILS ON INVOICES
        </AppText>
        <TextField
          label="UPI ID"
          value={upiId}
          onChangeText={setUpiId}
          placeholder="yourname@bank"
          autoCapitalize="none"
        />
        <TextField
          label="Bank details"
          value={bankDetails}
          onChangeText={setBankDetails}
          placeholder="Account name, number, IFSC"
          multiline
          numberOfLines={4}
        />
        <AppText variant="caption" color="tertiary">
          UPI ID and bank details are printed on invoice PDFs when filled in.
        </AppText>
      </Card>

      <View style={{ gap: spacing.md }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          UPI QR IMAGE
        </AppText>
        {qrUri ? (
          <Card variant="outlined" style={{ alignItems: 'center', gap: spacing.md }}>
            <Image
              source={{ uri: qrUri }}
              style={{ width: 180, height: 180, borderRadius: radius.md }}
              contentFit="contain"
            />
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Button label="Replace" size="sm" variant="tinted" onPress={() => void pickQr()} />
              <Button
                label="Remove"
                icon={Trash2}
                size="sm"
                variant="danger"
                onPress={async () => {
                  await deleteStoredImage(qrUri);
                  setQrUri(null);
                }}
              />
            </View>
          </Card>
        ) : (
          <Card variant="outlined" style={{ alignItems: 'center', gap: spacing.md }}>
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: radius.full,
                backgroundColor: colors.cardSecondary,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <QrCode size={28} color={colors.textTertiary} />
            </View>
            <AppText variant="footnote" color="secondary" align="center">
              Add a screenshot of your UPI QR so it is easy to share with customers.
            </AppText>
            <Button label="Add QR image" size="sm" variant="tinted" onPress={() => void pickQr()} />
          </Card>
        )}
        <AppText variant="caption" color="tertiary">
          The QR image is stored on this device and is not embedded in JSON backups.
        </AppText>
      </View>
    </Screen>
  );
}
