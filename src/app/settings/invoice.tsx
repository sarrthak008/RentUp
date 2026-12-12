import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SwitchRow, TextField } from '@/components/ui/input';
import { Screen } from '@/components/ui/screen';
import { setSettings } from '@/database/repositories/settings.repository';
import { useAppStore } from '@/store/app';
import { toast } from '@/store/toast';
import { spacing } from '@/theme';
import { successFeedback } from '@/utils/haptics';

export default function InvoiceSettingsScreen() {
  const settings = useAppStore((state) => state.settings);
  const refreshSettings = useAppStore((state) => state.refreshSettings);

  const [dueDays, setDueDays] = useState(settings.invoice_due_days || '7');
  const [taxRate, setTaxRate] = useState(settings.tax_rate || '0');
  const [terms, setTerms] = useState(settings.invoice_terms || '');
  const [footer, setFooter] = useState(settings.invoice_footer || '');
  const [signature, setSignature] = useState(settings.signature_name || '');
  const [showGst, setShowGst] = useState(settings.show_gst === '1');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const days = Number.parseInt(dueDays, 10);
    if (!Number.isFinite(days) || days < 0) {
      toast.error('Enter a valid due period');
      return;
    }
    const tax = Number.parseFloat(taxRate);
    if (!Number.isFinite(tax) || tax < 0 || tax > 100) {
      toast.error('Tax rate must be between 0 and 100');
      return;
    }
    setSaving(true);
    try {
      await setSettings({
        invoice_due_days: String(days),
        tax_rate: String(tax),
        invoice_terms: terms.trim(),
        invoice_footer: footer.trim(),
        signature_name: signature.trim(),
        show_gst: showGst ? '1' : '0',
      });
      await refreshSettings();
      successFeedback();
      toast.success('Invoice settings saved');
      router.back();
    } catch (error) {
      toast.error('Could not save settings', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      keyboardAvoiding
      footer={
        <Button label="Save settings" fullWidth size="lg" loading={saving} onPress={() => void save()} />
      }>
      <Card variant="outlined" style={{ gap: spacing.lg }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          DEFAULTS
        </AppText>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <View style={{ flex: 1 }}>
            <TextField
              label="Payment due (days)"
              value={dueDays}
              onChangeText={setDueDays}
              keyboardType="number-pad"
              hint="Added to the invoice issue date."
            />
          </View>
          <View style={{ flex: 1 }}>
            <TextField
              label="Tax rate (%)"
              value={taxRate}
              onChangeText={setTaxRate}
              keyboardType="decimal-pad"
              hint="Set 0 for no tax."
            />
          </View>
        </View>
        <SwitchRow
          label="Show GSTIN on invoice"
          description="Prints your GST number when available."
          value={showGst}
          onValueChange={setShowGst}
        />
      </Card>

      <View style={{ gap: spacing.lg }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          TEXT ON INVOICES
        </AppText>
        <TextField
          label="Terms & conditions"
          value={terms}
          onChangeText={setTerms}
          multiline
          numberOfLines={4}
          placeholder="Return condition, damage policy, transport"
        />
        <TextField
          label="Footer note"
          value={footer}
          onChangeText={setFooter}
          placeholder="Thank you for your business."
        />
        <TextField
          label="Signature label"
          value={signature}
          onChangeText={setSignature}
          placeholder="Authorised Signatory"
        />
      </View>

      <Card variant="flat">
        <AppText variant="caption" color="secondary">
          Tax is applied to new invoices only. Existing invoices keep their original snapshot. Tax
          is added on top of the line subtotal.
        </AppText>
      </Card>
    </Screen>
  );
}
