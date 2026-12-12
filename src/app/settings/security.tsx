import { FingerprintPattern, KeyRound, LockKeyhole, ShieldCheck, ShieldOff } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SwitchRow, TextField } from '@/components/ui/input';
import { ListGroup, ListRow, SectionHeader } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { SegmentedControl } from '@/components/ui/segmented';
import { setSettings } from '@/database/repositories/settings.repository';
import {
  authenticateWithBiometrics,
  clearPin,
  getBiometricCapability,
  hasPin,
  setPin,
  verifyPin,
  type BiometricCapability,
} from '@/services/security';
import { useAppStore } from '@/store/app';
import { useLockStore } from '@/store/lock';
import { toast } from '@/store/toast';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { successFeedback, warningFeedback } from '@/utils/haptics';

type PinMode = 'create' | 'change' | 'disable' | null;

export default function SecuritySettingsScreen() {
  const { colors } = useAppTheme();
  const settings = useAppStore((state) => state.settings);
  const refreshSettings = useAppStore((state) => state.refreshSettings);
  const lock = useLockStore((state) => state.lock);

  const pinEnabled = settings.pin_enabled === '1';
  const biometricSetting = settings.biometric_enabled === '1';
  const storedLength = Number.parseInt(settings.pin_length ?? '4', 10) || 4;

  const [pinExists, setPinExists] = useState<boolean | null>(null);
  const [capability, setCapability] = useState<BiometricCapability | null>(null);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [mode, setMode] = useState<PinMode>(null);
  const [pinLength, setPinLength] = useState<4 | 6>(storedLength === 6 ? 6 : 4);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      const [exists, cap] = await Promise.all([hasPin(), getBiometricCapability()]);
      setPinExists(exists);
      setCapability(cap);
    })();
  }, []);

  const resetForm = () => {
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
  };

  const open = (next: PinMode) => {
    resetForm();
    setPinLength(storedLength === 6 ? 6 : 4);
    setMode(next);
  };

  const close = () => {
    if (saving) return;
    setMode(null);
    resetForm();
  };

  const finishEnable = async (pin: string, length: 4 | 6) => {
    await setPin(pin);
    await setSettings({ pin_enabled: '1', pin_length: String(length) });
    await refreshSettings();
    setPinExists(true);
    successFeedback();
    toast.success('PIN protection enabled', 'RentUp will ask for your PIN when opened.');
    setMode(null);
    resetForm();
  };

  const submitPin = async () => {
    if (!mode) return;
    setSaving(true);
    try {
      if (mode === 'disable') {
        if (!(await verifyPin(currentPin))) {
          warningFeedback();
          toast.error('Incorrect PIN');
          return;
        }
        await clearPin();
        await setSettings({ pin_enabled: '0', biometric_enabled: '0' });
        await refreshSettings();
        setPinExists(false);
        toast.success('PIN protection removed');
        setMode(null);
        resetForm();
        return;
      }

      if (mode === 'change') {
        if (!(await verifyPin(currentPin))) {
          warningFeedback();
          toast.error('Current PIN is incorrect');
          return;
        }
      }

      if (newPin.length !== pinLength) {
        warningFeedback();
        toast.error(`Enter a ${pinLength}-digit PIN`);
        return;
      }
      if (newPin !== confirmPin) {
        warningFeedback();
        toast.error('The two PIN entries do not match');
        return;
      }
      if (mode === 'create') {
        await finishEnable(newPin, pinLength);
      } else {
        await setPin(newPin);
        await setSettings({ pin_length: String(pinLength) });
        await refreshSettings();
        successFeedback();
        toast.success('PIN updated');
        setMode(null);
        resetForm();
      }
    } catch (error) {
      toast.error('Could not save the PIN', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const onPinToggle = (value: boolean) => {
    if (value) {
      open(pinExists ? 'change' : 'create');
    } else if (pinEnabled) {
      open('disable');
    }
  };

  const onBiometricToggle = async (value: boolean) => {
    if (value) {
      if (!capability?.available || !capability.enrolled) {
        toast.error('Biometrics are not set up', 'Add a fingerprint or face unlock in device settings.');
        return;
      }
      setBiometricBusy(true);
      try {
        const ok = await authenticateWithBiometrics('Enable biometric unlock');
        if (!ok) {
          toast.error('Biometric check was not completed');
          return;
        }
        await setSettings({ biometric_enabled: '1' });
        await refreshSettings();
        successFeedback();
        toast.success('Biometric unlock enabled');
      } catch (error) {
        toast.error('Could not enable biometrics', error instanceof Error ? error.message : undefined);
      } finally {
        setBiometricBusy(false);
      }
    } else {
      await setSettings({ biometric_enabled: '0' });
      await refreshSettings();
      toast.success('Biometric unlock disabled');
    }
  };

  const title =
    mode === 'create'
      ? 'Set a PIN'
      : mode === 'change'
        ? 'Change PIN'
        : mode === 'disable'
          ? 'Turn off PIN'
          : 'Security';

  return (
    <>
      <Screen>
        <Card variant="outlined" style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: radius.full,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: pinEnabled ? colors.successSoft : colors.cardSecondary,
            }}>
            {pinEnabled ? (
              <ShieldCheck size={22} color={colors.success} />
            ) : (
              <ShieldOff size={22} color={colors.textSecondary} />
            )}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <AppText variant="callout" weight="semibold">
              {pinEnabled ? 'RentUp is protected' : 'RentUp is not protected'}
            </AppText>
            <AppText variant="caption" color="secondary">
              {pinEnabled
                ? 'A PIN is required each time the app opens.'
                : 'Add a PIN so nobody can open your business data.'}
            </AppText>
          </View>
        </Card>

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="App lock" />
          <Card variant="outlined" style={{ gap: spacing.lg }}>
            <SwitchRow
              label="PIN protection"
              description="Locks the app when it is opened or returns from the background."
              value={pinEnabled}
              onValueChange={onPinToggle}
              disabled={pinExists === null}
            />
            {pinEnabled ? (
              <Button
                label="Change PIN"
                icon={KeyRound}
                variant="secondary"
                size="sm"
                onPress={() => open('change')}
              />
            ) : null}
            <View style={{ height: 1, backgroundColor: colors.divider }} />
            <SwitchRow
              label={`${capability?.label ?? 'Biometrics'} unlock`}
              description={
                capability?.available && capability.enrolled
                  ? 'Use device biometrics instead of typing your PIN.'
                  : 'Not available on this device or no biometrics are enrolled.'
              }
              value={biometricSetting}
              onValueChange={(value) => void onBiometricToggle(value)}
              disabled={!pinEnabled || !capability?.available || !capability.enrolled || biometricBusy}
            />
          </Card>
        </View>

        {pinEnabled ? (
          <Button
            label="Lock RentUp now"
            icon={LockKeyhole}
            variant="secondary"
            fullWidth
            onPress={lock}
          />
        ) : null}

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="How it works" />
          <ListGroup>
            <ListRow
              title="Stored on this device"
              subtitle="Your PIN is hashed and kept in the device secure store. It is never uploaded or included in backups."
              icon={ShieldCheck}
              showChevron={false}
            />
            <ListRow
              title="Forgot your PIN?"
              subtitle="Uninstalling the app clears the PIN, but it also deletes local data unless you have a backup."
              icon={FingerprintPattern}
              showChevron={false}
            />
          </ListGroup>
        </View>
      </Screen>

      <BottomSheet
        visible={mode !== null}
        onClose={close}
        title={title}
        subtitle={
          mode === 'disable'
            ? 'Enter your current PIN to remove protection.'
            : mode === 'change'
              ? 'Enter your current PIN, then choose a new one.'
              : 'Choose a 4 or 6 digit PIN you will remember.'
        }
        footer={
          <Button
            label={mode === 'disable' ? 'Turn off PIN' : 'Save PIN'}
            variant={mode === 'disable' ? 'danger' : 'primary'}
            fullWidth
            loading={saving}
            onPress={() => void submitPin()}
          />
        }>
        {mode === 'change' || mode === 'disable' ? (
          <TextField
            label="Current PIN"
            value={currentPin}
            onChangeText={(value) => setCurrentPin(value.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            secureTextEntry
            maxLength={6}
            required
          />
        ) : null}

        {mode !== 'disable' ? (
          <>
            <View style={{ gap: 6 }}>
              <AppText variant="footnote" weight="semibold" color="secondary">
                PIN length
              </AppText>
              <SegmentedControl
                options={[
                  { value: '4', label: '4 digits' },
                  { value: '6', label: '6 digits' },
                ]}
                value={String(pinLength)}
                onChange={(value) => {
                  setPinLength(value === '6' ? 6 : 4);
                  setNewPin('');
                  setConfirmPin('');
                }}
              />
            </View>
            <TextField
              label="New PIN"
              value={newPin}
              onChangeText={(value) => setNewPin(value.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={pinLength}
              required
            />
            <TextField
              label="Confirm PIN"
              value={confirmPin}
              onChangeText={(value) => setConfirmPin(value.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={pinLength}
              required
            />
          </>
        ) : null}
      </BottomSheet>
    </>
  );
}
