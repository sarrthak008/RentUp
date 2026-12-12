import { BellRing, CalendarClock, Info, RefreshCw, Send, Truck, Wallet, Wrench, Package } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SwitchRow } from '@/components/ui/input';
import { ListGroup, ListRow, SectionHeader } from '@/components/ui/list';
import { Screen } from '@/components/ui/screen';
import { setSettings } from '@/database/repositories/settings.repository';
import {
  cancelAllNotifications,
  getScheduledCount,
  rescheduleNotifications,
  sendTestNotification,
} from '@/services/notifications';
import { useAppStore } from '@/store/app';
import { toast } from '@/store/toast';
import { radius, spacing } from '@/theme';
import { useAppTheme } from '@/theme/use-app-theme';
import { successFeedback } from '@/utils/haptics';

const TOGGLES = [
  {
    key: 'notify_daily',
    label: 'Daily summary',
    description: 'A morning reminder to review dues, returns and stock.',
    icon: CalendarClock,
  },
  {
    key: 'notify_returns',
    label: 'Returns due',
    description: 'A reminder on the day equipment is expected back.',
    icon: Truck,
  },
  {
    key: 'notify_payments',
    label: 'Outstanding payments',
    description: 'A daily nudge to review invoices with pending balances.',
    icon: Wallet,
  },
  {
    key: 'notify_low_stock',
    label: 'Low stock',
    description: 'An evening reminder to check items that are low or out.',
    icon: Package,
  },
  {
    key: 'notify_maintenance',
    label: 'Machine maintenance',
    description: 'A reminder to review machines due for service.',
    icon: Wrench,
  },
] as const;

type ToggleKey = (typeof TOGGLES)[number]['key'];

export default function NotificationsSettingsScreen() {
  const { colors } = useAppTheme();
  const settings = useAppStore((state) => state.settings);
  const refreshSettings = useAppStore((state) => state.refreshSettings);
  const [values, setValues] = useState<Record<ToggleKey, boolean>>({
    notify_daily: settings.notify_daily === '1',
    notify_returns: settings.notify_returns === '1',
    notify_payments: settings.notify_payments === '1',
    notify_low_stock: settings.notify_low_stock === '1',
    notify_maintenance: settings.notify_maintenance === '1',
  });
  const [scheduled, setScheduled] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadCount = async () => {
    try {
      setScheduled(await getScheduledCount());
    } catch {
      setScheduled(null);
    }
  };

  useEffect(() => {
    void loadCount();
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await setSettings({
        notify_daily: values.notify_daily ? '1' : '0',
        notify_returns: values.notify_returns ? '1' : '0',
        notify_payments: values.notify_payments ? '1' : '0',
        notify_low_stock: values.notify_low_stock ? '1' : '0',
        notify_maintenance: values.notify_maintenance ? '1' : '0',
      });
      await refreshSettings();
      const result = await rescheduleNotifications();
      await loadCount();
      successFeedback();
      if (result.enabled) {
        toast.success('Reminders updated', `${result.scheduled} notification(s) scheduled.`);
      } else {
        toast.success('Reminders updated', 'No reminders are enabled right now.');
      }
    } catch (error) {
      toast.error('Could not update reminders', error instanceof Error ? error.message : undefined);
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    setBusy(true);
    try {
      await sendTestNotification();
      toast.success('Test sent', 'A notification should appear in a couple of seconds.');
      setTimeout(() => void loadCount(), 3500);
    } catch (error) {
      toast.error('Could not send test', error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const clear = async () => {
    setBusy(true);
    try {
      await cancelAllNotifications();
      await loadCount();
      toast.success('Reminders cleared');
    } catch (error) {
      toast.error('Could not clear reminders', error instanceof Error ? error.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Card variant="outlined" style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: radius.full,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.accentSoft,
          }}>
          <BellRing size={22} color={colors.accent} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="callout" weight="semibold">
            {scheduled === null ? 'Checking reminders…' : `${scheduled} reminder(s) scheduled`}
          </AppText>
          <AppText variant="caption" color="secondary">
            Reminders are local to this device and do not use any server.
          </AppText>
        </View>
      </Card>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Reminders" />
        <Card variant="outlined" style={{ gap: spacing.lg }}>
          {TOGGLES.map((toggle) => (
            <SwitchRow
              key={toggle.key}
              label={toggle.label}
              description={toggle.description}
              value={values[toggle.key]}
              onValueChange={(value) => setValues((current) => ({ ...current, [toggle.key]: value }))}
            />
          ))}
        </Card>
      </View>

      <View style={{ gap: spacing.md }}>
        <Button
          label="Save & schedule reminders"
          icon={RefreshCw}
          fullWidth
          size="lg"
          loading={saving}
          onPress={() => void save()}
        />
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button
            label="Send test"
            icon={Send}
            variant="secondary"
            style={{ flex: 1 }}
            loading={busy}
            onPress={() => void test()}
          />
          <Button
            label="Clear all"
            variant="secondary"
            style={{ flex: 1 }}
            disabled={busy}
            onPress={() => void clear()}
          />
        </View>
      </View>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title="Details" />
        <ListGroup>
          <ListRow
            title="Permission"
            subtitle="RentUp asks for notification permission the first time you enable a reminder."
            icon={Info}
            showChevron={false}
          />
          <ListRow
            title="Delivery"
            subtitle="Android may delay reminders slightly to save battery. They still arrive the same day."
            icon={CalendarClock}
            showChevron={false}
          />
          <ListRow
            title="Development builds"
            subtitle="Expo Go limits some notification behaviour. Use a development build for reliable reminders."
            icon={Info}
            showChevron={false}
          />
        </ListGroup>
      </View>
    </Screen>
  );
}
