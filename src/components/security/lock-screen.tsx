import { Delete, FingerprintPattern, Lock } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/app-text';
import { authenticateWithBiometrics, verifyPin } from '@/services/security';
import { useAppStore } from '@/store/app';
import { useLockStore } from '@/store/lock';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { successFeedback, warningFeedback } from '@/utils/haptics';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'delete'];

export function LockScreen() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const settings = useAppStore((state) => state.settings);
  const unlock = useLockStore((state) => state.unlock);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const shake = useRef(new Animated.Value(0)).current;
  const pinLength = Math.min(6, Math.max(4, Number.parseInt(settings.pin_length ?? '4', 10) || 4));
  const biometricEnabled = settings.biometric_enabled === '1';

  const fail = useCallback(
    (message: string) => {
      warningFeedback();
      setError(message);
      setPin('');
      Animated.sequence([
        Animated.timing(shake, { toValue: 10, duration: 50, useNativeDriver: true }),
        Animated.timing(shake, { toValue: -10, duration: 50, useNativeDriver: true }),
        Animated.timing(shake, { toValue: 6, duration: 50, useNativeDriver: true }),
        Animated.timing(shake, { toValue: 0, duration: 50, useNativeDriver: true }),
      ]).start();
    },
    [shake]
  );

  const tryBiometrics = useCallback(async () => {
    if (biometricBusy) return;
    setBiometricBusy(true);
    try {
      const ok = await authenticateWithBiometrics();
      if (ok) {
        successFeedback();
        unlock();
      }
    } finally {
      setBiometricBusy(false);
    }
  }, [biometricBusy, unlock]);

  useEffect(() => {
    if (biometricEnabled) void tryBiometrics();
    // Only attempt once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let active = true;
    if (pin.length !== pinLength) return;
    setChecking(true);
    verifyPin(pin)
      .then((ok) => {
        if (!active) return;
        if (ok) {
          successFeedback();
          unlock();
        } else {
          fail('Incorrect PIN. Try again.');
        }
      })
      .catch(() => fail('Could not verify the PIN.'))
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [fail, pin, pinLength, unlock]);

  const onKey = (key: string) => {
    setError(null);
    if (key === 'delete') {
      setPin((current) => current.slice(0, -1));
      return;
    }
    if (!key || pin.length >= pinLength || checking) return;
    setPin((current) => `${current}${key}`);
  };

  return (
    <View style={[styles.overlay, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <View style={styles.content}>
        <View style={[styles.lockIcon, { backgroundColor: colors.accentSoft }]}>
          <Lock size={26} color={colors.accent} strokeWidth={2.1} />
        </View>
        <View style={{ alignItems: 'center', gap: 4 }}>
          <AppText variant="title1">RentUp is locked</AppText>
          <AppText variant="callout" color="secondary">
            Enter your PIN to continue
          </AppText>
        </View>

        <Animated.View style={[styles.dots, { transform: [{ translateX: shake }] }]}>
          {Array.from({ length: pinLength }).map((_, index) => (
            <View
              key={index}
              style={[
                styles.dot,
                {
                  backgroundColor: index < pin.length ? colors.accent : 'transparent',
                  borderColor: index < pin.length ? colors.accent : colors.textTertiary,
                },
              ]}
            />
          ))}
        </Animated.View>

        <AppText variant="footnote" color={error ? 'danger' : 'secondary'} style={{ minHeight: 18 }}>
          {error ?? (checking ? 'Checking…' : ' ')}
        </AppText>

        <View style={styles.keypad}>
          {KEYS.map((key, index) => {
            if (key === '') return <View key={`blank-${index}`} style={styles.key} />;
            const isDelete = key === 'delete';
            return (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={isDelete ? 'Delete digit' : `Digit ${key}`}
                onPress={() => onKey(key)}
                style={({ pressed }) => [
                  styles.key,
                  {
                    backgroundColor: isDelete ? 'transparent' : colors.cardSecondary,
                    opacity: pressed ? 0.55 : 1,
                  },
                ]}>
                {isDelete ? (
                  <Delete size={24} color={colors.textSecondary} />
                ) : (
                  <AppText variant="title2" weight="medium">
                    {key}
                  </AppText>
                )}
              </Pressable>
            );
          })}
        </View>

        {biometricEnabled ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void tryBiometrics()}
            disabled={biometricBusy}
            style={({ pressed }) => [styles.biometric, pressed && { opacity: 0.6 }]}>
            <FingerprintPattern size={24} color={colors.accent} />
            <AppText variant="callout" color="accent" weight="semibold">
              {biometricBusy ? 'Waiting for biometrics…' : 'Unlock with biometrics'}
            </AppText>
          </Pressable>
        ) : null}
      </View>
      <AppText variant="caption" color="tertiary" align="center" style={{ paddingBottom: insets.bottom + spacing.lg }}>
        Your PIN is stored securely on this device only.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 2000,
    elevation: 2000,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing['3xl'],
  },
  lockIcon: {
    width: 60,
    height: 60,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
  },
  keypad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: 276,
    marginTop: spacing.sm,
  },
  key: {
    width: 92,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
  },
  biometric: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    marginTop: spacing.sm,
  },
});
