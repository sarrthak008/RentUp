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
  Palette,
  Receipt,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
  Wallet,
} from 'lucide-react-native';
import { View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Card } from '@/components/ui/card';
import { ListGroup, ListRow, SectionHeader } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { useAppStore } from '@/store/app';
import { useLockStore } from '@/store/lock';
import { spacing } from '@/theme';

export default function SettingsScreen() {
  const firm = useAppStore((state) => state.firm);
  const settings = useAppStore((state) => state.settings);
  const lock = useLockStore((state) => state.lock);

  return (
    <Screen>
      <Card variant="outlined" style={{ gap: spacing.sm }}>
        <AppText variant="title3">{firm?.name ?? 'Your firm'}</AppText>
        <AppText variant="footnote" color="secondary">
          {[firm?.city, firm?.state].filter(Boolean).join(', ') || 'Add your business details'}
        </AppText>
      </Card>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Business" />
        <ListGroup>
          <ListRow
            title="Firm profile"
            subtitle="Name, contact, address, GSTIN and logo"
            icon={Building}
            onPress={() => router.push('/settings/firm')}
          />
          <ListRow
            title="Invoice settings"
            subtitle="Due days, tax, terms, footer and signature"
            icon={SlidersHorizontal}
            onPress={() => router.push('/settings/invoice')}
          />
          <ListRow
            title="Rental defaults"
            subtitle="Billing basis, rental days and advance"
            icon={Palette}
            onPress={() => router.push('/settings/preferences')}
          />
          <ListRow
            title="Payment details"
            subtitle="UPI ID, bank details and QR image"
            icon={CreditCard}
            onPress={() => router.push('/settings/payments')}
          />
        </ListGroup>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Operations" />
        <ListGroup>
          <ListRow title="Categories" subtitle="Organise inventory" icon={Tag} onPress={() => router.push('/categories')} />
          <ListRow title="Invoices" subtitle="Balances and receipts" icon={FileText} onPress={() => router.push('/invoices')} />
          <ListRow title="Payments" subtitle="Collection history" icon={Wallet} onPress={() => router.push('/payments')} />
          <ListRow title="Expenses" subtitle="Costs and receipts" icon={Receipt} onPress={() => router.push('/expenses')} />
          <ListRow title="Machines" subtitle="Sessions and maintenance" icon={Gauge} onPress={() => router.push('/machines')} />
          <ListRow title="Reports" subtitle="Money and operations" icon={ChartColumn} onPress={() => router.push('/reports')} />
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
            subtitle={settings.pin_enabled === '1' ? 'PIN and biometric lock enabled' : 'Protect RentUp with a PIN'}
            icon={ShieldCheck}
            onPress={() => router.push('/settings/security')}
          />
          <ListRow
            title="Backup & restore"
            subtitle="Export, import or merge data"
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
            subtitle="Version, storage and privacy"
            icon={Info}
            onPress={() => router.push('/settings/about')}
          />
        </ListGroup>
      </View>

      {settings.pin_enabled === '1' ? (
        <ListGroup>
          <ListRow
            title="Lock RentUp now"
            icon={ShieldCheck}
            onPress={lock}
            showChevron={false}
            destructive
          />
        </ListGroup>
      ) : null}
    </Screen>
  );
}
