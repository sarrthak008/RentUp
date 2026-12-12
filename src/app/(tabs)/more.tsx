import Constants from 'expo-constants';
import { router } from 'expo-router';
import {
  Bell,
  Building,
  ChartColumn,
  CreditCard,
  Database,
  FileText,
  Gauge,
  History,
  Info,
  Lock,
  Palette,
  Receipt,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
  Wallet,
} from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/ui/app-text';
import { Card } from '@/components/ui/card';
import { ListGroup, ListRow, SectionHeader } from '@/components/ui/list';
import { TabHeader } from '@/components/ui/tab-header';
import { getDatabaseStats } from '@/database';
import { useAsyncData } from '@/hooks/use-async-data';
import { useAppStore } from '@/store/app';
import { useLockStore } from '@/store/lock';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function MoreScreen() {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const settings = useAppStore((state) => state.settings);
  const firm = useAppStore((state) => state.firm);
  const lock = useLockStore((state) => state.lock);
  const { data: stats } = useAsyncData(getDatabaseStats);
  const pinEnabled = settings.pin_enabled === '1';

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <TabHeader title="More" subtitle={firm?.name ?? 'RentUp'} />
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.xl,
          paddingBottom: insets.bottom + 110,
          gap: spacing.xl,
        }}
        showsVerticalScrollIndicator={false}>
        <Card style={{ gap: spacing.md }} variant="outlined">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <View style={[styles.badgeIcon, { backgroundColor: colors.accentSoft }]}>
              <Building size={22} color={colors.accent} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="title3" numberOfLines={1}>
                {firm?.name ?? 'Your firm'}
              </AppText>
              <AppText variant="caption" color="secondary" numberOfLines={1}>
                {[firm?.city, firm?.state].filter(Boolean).join(', ') || 'Add your business details'}
              </AppText>
            </View>
            <Pressable onPress={() => router.push('/settings/firm')} hitSlop={10}>
              <AppText variant="callout" color="accent" weight="semibold">
                Edit
              </AppText>
            </Pressable>
          </View>
        </Card>

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Business" />
          <ListGroup>
            <ListRow
              title="Invoices"
              subtitle="Balances, receipts and PDFs"
              icon={FileText}
              onPress={() => router.push('/invoices')}
            />
            <ListRow
              title="Payments"
              subtitle="Receipts and collection history"
              icon={Wallet}
              onPress={() => router.push('/payments')}
            />
            <ListRow
              title="Expenses"
              subtitle="Costs, categories and receipts"
              icon={Receipt}
              onPress={() => router.push('/expenses')}
            />
            <ListRow
              title="Machines"
              subtitle="Hour meters, sessions and service"
              icon={Gauge}
              onPress={() => router.push('/machines')}
            />
            <ListRow
              title="Reports"
              subtitle="Income, stock, damages and profit"
              icon={ChartColumn}
              onPress={() => router.push('/reports')}
            />
          </ListGroup>
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Manage" />
          <ListGroup>
            <ListRow
              title="Categories"
              subtitle="Organise your inventory"
              icon={Tag}
              onPress={() => router.push('/categories')}
            />
            <ListRow
              title="Firm & invoice details"
              subtitle="Logo, numbering and branding"
              icon={Building}
              onPress={() => router.push('/settings/firm')}
            />
            <ListRow
              title="Invoice settings"
              subtitle="Terms, tax and footer"
              icon={SlidersHorizontal}
              onPress={() => router.push('/settings/invoice')}
            />
            <ListRow
              title="Rental defaults"
              subtitle="Billing, due dates and advance"
              icon={Palette}
              onPress={() => router.push('/settings/preferences')}
            />
            <ListRow
              title="Payment details"
              subtitle="UPI ID, bank details and QR"
              icon={CreditCard}
              onPress={() => router.push('/settings/payments')}
            />
          </ListGroup>
        </View>

        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="App" />
          <ListGroup>
            <ListRow
              title="Notifications"
              subtitle="Local reminders for returns and dues"
              icon={Bell}
              onPress={() => router.push('/settings/notifications')}
            />
            <ListRow
              title="Security"
              subtitle={pinEnabled ? 'PIN and biometric lock enabled' : 'Protect RentUp with a PIN'}
              icon={ShieldCheck}
              onPress={() => router.push('/settings/security')}
            />
            <ListRow
              title="Backup & restore"
              subtitle="Export, import or merge your data"
              icon={Database}
              onPress={() => router.push('/settings/backup')}
            />
            <ListRow
              title="Activity log"
              subtitle="Recent changes on this device"
              icon={History}
              onPress={() => router.push('/settings/activity')}
            />
            <ListRow
              title="About RentUp"
              subtitle="Version and data information"
              icon={Info}
              onPress={() => router.push('/settings/about')}
            />
          </ListGroup>
        </View>

        {pinEnabled ? (
          <ListGroup>
            <ListRow
              title="Lock RentUp now"
              icon={Lock}
              onPress={lock}
              showChevron={false}
              destructive
            />
          </ListGroup>
        ) : null}

        <View style={styles.footer}>
          <AppText variant="caption" color="tertiary" align="center">
            RentUp v{Constants.expoConfig?.version ?? '1.0.0'} · offline-first
          </AppText>
          {stats ? (
            <AppText variant="tiny" color="tertiary" align="center">
              {formatBytes(stats.size)} · schema v{stats.schemaVersion}
            </AppText>
          ) : null}
          <AppText variant="tiny" color="tertiary" align="center">
            All data stays on this device.
          </AppText>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  badgeIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    alignItems: 'center',
    gap: 2,
    paddingTop: spacing.md,
  },
  settingsIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
