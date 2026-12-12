import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import LicenseScreen from '@/app/lincense'; // <-- Import LicenseScreen directly
import { LockScreen } from '@/components/security/lock-screen';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { ToastHost } from '@/components/ui/toast-host';
import {
  getSavedLicense,
  removeLicense,
  verifyLicenseWithServer,
} from '@/services/lincese';
import { useAppStore } from '@/store/app';
import { useLockStore } from '@/store/lock';
import { colors as palette, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';

void SplashScreen.preventAutoHideAsync();

const navigationLight = {
  dark: false,
  colors: {
    primary: palette.light.accent,
    background: palette.light.background,
    card: palette.light.backgroundElevated,
    text: palette.light.text,
    border: palette.light.border,
    notification: palette.light.danger,
  },
  fonts: {
    regular: { fontFamily: 'System', fontWeight: '400' as const },
    medium: { fontFamily: 'System', fontWeight: '500' as const },
    bold: { fontFamily: 'System', fontWeight: '700' as const },
    heavy: { fontFamily: 'System', fontWeight: '800' as const },
  },
};

const navigationDark = {
  dark: true,
  colors: {
    primary: palette.dark.accent,
    background: palette.dark.background,
    card: palette.dark.backgroundElevated,
    text: palette.dark.text,
    border: palette.dark.border,
    notification: palette.dark.danger,
  },
  fonts: navigationLight.fonts,
};

function BootError({ message }: { message: string }) {
  const { colors } = useAppTheme();
  const initialize = useAppStore((state) => state.initialize);
  return (
    <View style={[styles.boot, { backgroundColor: colors.background }]}>
      <AppText variant="title2">RentUp could not start</AppText>
      <AppText variant="callout" color="secondary" align="center">
        {message}
      </AppText>
      <Button label="Try again" onPress={() => void initialize()} />
    </View>
  );
}

export default function RootLayout() {
  const { colors, scheme } = useAppTheme();
  const ready = useAppStore((state) => state.ready);
  const bootError = useAppStore((state) => state.bootError);
  const initialize = useAppStore((state) => state.initialize);
  const settings = useAppStore((state) => state.settings);
  const locked = useLockStore((state) => state.locked);
  const lock = useLockStore((state) => state.lock);
  const unlockedOnce = useRef(false);

  const [licenseChecked, setLicenseChecked] = useState(false);
  const [isLicensed, setIsLicensed] = useState(false);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  // Verify saved license on app startup
  useEffect(() => {
    let mounted = true;

    async function checkLicense() {
      const savedKey = await getSavedLicense();
      if (!savedKey) {
        if (mounted) {
          setIsLicensed(false);
          setLicenseChecked(true);
        }
        return;
      }

      const result = await verifyLicenseWithServer(savedKey);
      if (!result.valid) {
        await removeLicense();
      }

      if (mounted) {
        setIsLicensed(result.valid);
        setLicenseChecked(true);
      }
    }

    void checkLicense();
    return () => {
      mounted = false;
    };
  }, []);

  // Hide splash screen only after both app init and license check finish
  useEffect(() => {
    if (ready && licenseChecked) {
      void SplashScreen.hideAsync();
    }
  }, [ready, licenseChecked]);

  const pinEnabled = settings.pin_enabled === '1';

  useEffect(() => {
    if (!ready || !isLicensed) return;
    if (!pinEnabled) {
      useLockStore.getState().unlock();
      return;
    }
    if (!unlockedOnce.current) {
      unlockedOnce.current = true;
      lock();
    }
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'background' || next === 'inactive') lock();
    });
    return () => subscription.remove();
  }, [lock, pinEnabled, ready, isLicensed]);

  const navigationTheme = useMemo(
    () => (scheme === 'dark' ? navigationDark : navigationLight),
    [scheme]
  );

  if (!ready || !licenseChecked) {
    return <View style={{ flex: 1, backgroundColor: colors.background }} />;
  }

  if (bootError) {
    return (
      <ThemeProvider value={navigationTheme}>
        <BootError message={bootError} />
      </ThemeProvider>
    );
  }

  // <-- Block <Stack> completely until licensed
  if (!isLicensed) {
    return (
      <ThemeProvider value={navigationTheme}>
        <StatusBar style="light" />
        <LicenseScreen onActivated={() => setIsLicensed(true)} />
        <ToastHost />
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.backgroundElevated },
            headerTintColor: colors.accent,
            headerTitleStyle: { color: colors.text, fontWeight: '600' },
            headerShadowVisible: false,
            contentStyle: { backgroundColor: colors.background },
            headerBackButtonDisplayMode: 'minimal',
          }}>
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="setup" options={{ headerShown: false, gestureEnabled: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="items/new" options={{ title: 'New item', presentation: 'modal' }} />
          <Stack.Screen name="items/[id]/index" options={{ title: 'Item' }} />
          <Stack.Screen name="items/[id]/edit" options={{ title: 'Edit item', presentation: 'modal' }} />
          <Stack.Screen name="categories/index" options={{ title: 'Categories' }} />
          <Stack.Screen name="customers/new" options={{ title: 'New customer', presentation: 'modal' }} />
          <Stack.Screen name="customers/[id]/index" options={{ title: 'Customer' }} />
          <Stack.Screen name="customers/[id]/edit" options={{ title: 'Edit customer', presentation: 'modal' }} />
          <Stack.Screen name="rentals/new" options={{ title: 'New rental' }} />
          <Stack.Screen name="rentals/[id]/index" options={{ title: 'Rental' }} />
          <Stack.Screen name="rentals/[id]/return" options={{ title: 'Record return', presentation: 'modal' }} />
          <Stack.Screen name="invoices/index" options={{ title: 'Invoices' }} />
          <Stack.Screen name="invoices/[id]/index" options={{ title: 'Invoice' }} />
          <Stack.Screen name="payments/index" options={{ title: 'Payments' }} />
          <Stack.Screen name="expenses/index" options={{ title: 'Expenses' }} />
          <Stack.Screen name="expenses/new" options={{ title: 'Add expense', presentation: 'modal' }} />
          <Stack.Screen name="machines/index" options={{ title: 'Machines' }} />
          <Stack.Screen name="machines/new" options={{ title: 'New machine', presentation: 'modal' }} />
          <Stack.Screen name="machines/[id]/index" options={{ title: 'Machine' }} />
          <Stack.Screen name="reports/index" options={{ title: 'Reports' }} />
          <Stack.Screen name="reports/[type]" options={{ title: 'Report' }} />
          <Stack.Screen name="settings/index" options={{ title: 'Settings' }} />
          <Stack.Screen name="settings/firm" options={{ title: 'Firm profile' }} />
          <Stack.Screen name="settings/invoice" options={{ title: 'Invoice settings' }} />
          <Stack.Screen name="settings/preferences" options={{ title: 'Rental defaults' }} />
          <Stack.Screen name="settings/payments" options={{ title: 'Payment details' }} />
          <Stack.Screen name="settings/notifications" options={{ title: 'Notifications' }} />
          <Stack.Screen name="settings/security" options={{ title: 'Security' }} />
          <Stack.Screen name="settings/backup" options={{ title: 'Backup & restore' }} />
          <Stack.Screen name="settings/activity" options={{ title: 'Activity log' }} />
          <Stack.Screen name="settings/about" options={{ title: 'About RentUp' }} />
        </Stack>
        {locked && pinEnabled ? <LockScreen /> : null}
        <ToastHost />
      </View>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing['3xl'],
  },
});