import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { getDatabase } from '@/database';
import { getSettings, isTruthy } from '@/database/repositories/settings.repository';

const CHANNEL_ID = 'rentup-reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

// On Android the channel must exist BEFORE we ask for permission (Android 13+).
async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'RentUp reminders',
    importance: AndroidImportance.DEFAULT,
  });
}

export async function ensureNotificationPermission(): Promise<boolean> {
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

async function cancelTagged(tag: string): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((request) => request.content.data?.rentupTag === tag)
      .map((request) => Notifications.cancelScheduledNotificationAsync(request.identifier))
  );
}

type RentalReminder = { rental_number: string; customer_name: string; expected_return_date: string };

export async function rescheduleNotifications(): Promise<{ scheduled: number; enabled: boolean }> {
  const settings = await getSettings();
  const anyEnabled =
    isTruthy(settings.notify_daily) ||
    isTruthy(settings.notify_returns) ||
    isTruthy(settings.notify_payments) ||
    isTruthy(settings.notify_low_stock) ||
    isTruthy(settings.notify_maintenance);
  if (!anyEnabled) {
    await Notifications.cancelAllScheduledNotificationsAsync();
    return { scheduled: 0, enabled: false };
  }
  const granted = await ensureNotificationPermission();
  if (!granted) return { scheduled: 0, enabled: false };

  await Promise.all(
    ['daily', 'returns', 'payments', 'low_stock', 'maintenance'].map((tag) => cancelTagged(tag))
  );

  let scheduled = 0;
  const schedule = async (request: Notifications.NotificationRequestInput) => {
    await Notifications.scheduleNotificationAsync(request);
    scheduled += 1;
  };

  if (isTruthy(settings.notify_daily)) {
    await schedule({
      content: {
        title: 'RentUp daily summary',
        body: 'Review rentals due back, outstanding payments and stock alerts for today.',
        data: { rentupTag: 'daily' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 8,
        minute: 30,
        channelId: CHANNEL_ID,
      },
    });
  }

  if (isTruthy(settings.notify_returns)) {
    const db = await getDatabase();
    const rentals = await db.getAllAsync<RentalReminder>(
      `SELECT r.rental_number, c.name as customer_name, r.expected_return_date
       FROM rentals r JOIN customers c ON c.id = r.customer_id
       WHERE r.status IN ('active','partially_returned')
         AND r.expected_return_date IS NOT NULL
         AND date(r.expected_return_date) >= date('now')
         AND date(r.expected_return_date) <= date('now', '+60 days')
       LIMIT 40`
    );
    for (const rental of rentals) {
      const due = new Date(`${rental.expected_return_date.slice(0, 10)}T09:00:00`);
      if (Number.isNaN(due.getTime()) || due.getTime() <= Date.now()) continue;
      await schedule({
        content: {
          title: `Return due: ${rental.rental_number}`,
          body: `${rental.customer_name} is expected to return equipment today.`,
          data: { rentupTag: 'returns', rentalNumber: rental.rental_number },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: due,
          channelId: CHANNEL_ID,
        },
      });
    }
  }

  if (isTruthy(settings.notify_payments)) {
    await schedule({
      content: {
        title: 'Outstanding payments',
        body: 'Open RentUp to review invoices with pending balances.',
        data: { rentupTag: 'payments' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 10,
        minute: 0,
        channelId: CHANNEL_ID,
      },
    });
  }

  if (isTruthy(settings.notify_low_stock)) {
    await schedule({
      content: {
        title: 'Stock check',
        body: 'Take a moment to review items that are low or fully rented out.',
        data: { rentupTag: 'low_stock' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 18,
        minute: 0,
        channelId: CHANNEL_ID,
      },
    });
  }

  if (isTruthy(settings.notify_maintenance)) {
    await schedule({
      content: {
        title: 'Maintenance check',
        body: 'Review machines due for service and open maintenance records.',
        data: { rentupTag: 'maintenance' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 9,
        minute: 30,
        channelId: CHANNEL_ID,
      },
    });
  }

  return { scheduled, enabled: true };
}

export async function sendTestNotification(): Promise<void> {
  const granted = await ensureNotificationPermission();
  if (!granted) throw new Error('Notification permission was not granted.');
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'RentUp is ready',
      body: 'Local reminders are working on this device.',
      data: { rentupTag: 'test' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 2, channelId: CHANNEL_ID },
  });
}

export async function getScheduledCount(): Promise<number> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  return scheduled.length;
}

export async function cancelAllNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}