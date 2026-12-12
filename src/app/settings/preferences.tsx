import { router } from 'expo-router';
import { Moon, Smartphone, Sun } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SwitchRow, TextField } from '@/components/ui/input';
import { Screen } from '@/components/ui/screen';
import { SelectField } from '@/components/ui/select-field';
import { SegmentedControl } from '@/components/ui/segmented';
import { setSettings } from '@/database/repositories/settings.repository';
import { useAppStore } from '@/store/app';
import { useThemeStore } from '@/store/theme';
import { toast } from '@/store/toast';
import { spacing, type ThemeMode } from '@/theme';
import { successFeedback } from '@/utils/haptics';
import { BILLING_TYPES, PAYMENT_MODES } from '@/utils/labels';

export default function PreferencesScreen() {
  const settings = useAppStore((state) => state.settings);
  const refreshSettings = useAppStore((state) => state.refreshSettings);
  const mode = useThemeStore((state) => state.mode);
  const setMode = useThemeStore((state) => state.setMode);

  const [defaultBilling, setDefaultBilling] = useState(settings.default_billing_type || 'daily');
  const [rentalDays, setRentalDays] = useState(settings.default_rental_days || '1');
  const [paymentMode, setPaymentMode] = useState(settings.default_payment_mode || 'cash');
  const [advanceMode, setAdvanceMode] = useState(settings.default_advance_mode || 'cash');
  const [allowAdvance, setAllowAdvance] = useState(settings.allow_advance === '1');
  const [lowStock, setLowStock] = useState(settings.low_stock_default || '2');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const days = Number.parseInt(rentalDays, 10);
    if (!Number.isFinite(days) || days < 1) {
      toast.error('Default rental days must be at least 1');
      return;
    }
    const threshold = Number.parseInt(lowStock, 10);
    if (!Number.isFinite(threshold) || threshold < 0) {
      toast.error('Low stock threshold cannot be negative');
      return;
    }
    setSaving(true);
    try {
      await setSettings({
        appearance: mode,
        default_billing_type: defaultBilling,
        default_rental_days: String(days),
        default_payment_mode: paymentMode,
        default_advance_mode: advanceMode,
        allow_advance: allowAdvance ? '1' : '0',
        low_stock_default: String(threshold),
      });
      await refreshSettings();
      successFeedback();
      toast.success('Preferences saved');
      router.back();
    } catch (error) {
      toast.error('Could not save preferences', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      keyboardAvoiding
      footer={
        <Button label="Save preferences" fullWidth size="lg" loading={saving} onPress={() => void save()} />
      }>
      <Card variant="outlined" style={{ gap: spacing.md }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          APPEARANCE
        </AppText>
        <SegmentedControl
          options={[
            { value: 'system', label: 'System' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
          value={mode}
          onChange={(value) => setMode(value as ThemeMode)}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {[
            { icon: Smartphone, label: 'System' },
            { icon: Sun, label: 'Light' },
            { icon: Moon, label: 'Dark' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <View key={item.label} style={{ alignItems: 'center', gap: 2, flex: 1 }}>
                <Icon size={16} color="#8E8E93" />
                <AppText variant="tiny" color="tertiary">
                  {item.label}
                </AppText>
              </View>
            );
          })}
        </View>
      </Card>

      <View style={{ gap: spacing.lg }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          RENTAL DEFAULTS
        </AppText>
        <SelectField
          label="Default billing basis"
          value={defaultBilling}
          onChange={setDefaultBilling}
          options={BILLING_TYPES.map((type) => ({ value: type.value, label: type.label }))}
        />
        <TextField
          label="Default rental period (days)"
          value={rentalDays}
          onChangeText={setRentalDays}
          keyboardType="number-pad"
          hint="Used to pre-fill the expected return date."
        />
        <TextField
          label="Low stock alert threshold"
          value={lowStock}
          onChangeText={setLowStock}
          keyboardType="number-pad"
          hint="Default for new items. Each item can override this."
        />
      </View>

      <View style={{ gap: spacing.lg }}>
        <AppText variant="footnote" weight="semibold" color="secondary">
          PAYMENTS
        </AppText>
        <SelectField
          label="Default payment mode"
          value={paymentMode}
          onChange={setPaymentMode}
          options={PAYMENT_MODES}
        />
        <SelectField
          label="Default advance mode"
          value={advanceMode}
          onChange={setAdvanceMode}
          options={PAYMENT_MODES}
        />
        <SwitchRow
          label="Allow advance payments"
          description="Shows the advance field when creating rentals."
          value={allowAdvance}
          onValueChange={setAllowAdvance}
        />
      </View>
    </Screen>
  );
}
