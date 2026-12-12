import { getDatabase } from '@/database';
import { nowIso } from '@/utils/dates';

export const DEFAULT_SETTINGS: Record<string, string> = {
  appearance: 'system',
  invoice_prefix: 'INV',
  financial_year: '',
  invoice_due_days: '7',
  default_billing_type: 'daily',
  default_rental_days: '1',
  default_payment_mode: 'cash',
  default_advance_mode: 'cash',
  tax_rate: '0',
  invoice_terms: 'Equipment must be returned in the same condition. Damages and missing items will be charged separately.',
  invoice_footer: 'Thank you for your business.',
  signature_name: 'Authorised Signatory',
  show_gst: '0',
  upi_id: '',
  bank_details: '',
  upi_qr_uri: '',
  notify_payments: '0',
  notify_returns: '0',
  notify_low_stock: '0',
  notify_maintenance: '0',
  notify_daily: '0',
  pin_enabled: '0',
  pin_length: '4',
  biometric_enabled: '0',
  last_backup_at: '',
  low_stock_default: '2',
  allow_advance: '0',
};

export type AppSettings = Record<string, string>;

export async function getSettings(): Promise<AppSettings> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
  const stored = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  return { ...DEFAULT_SETTINGS, ...stored };
}

export async function getSetting(key: string, fallback?: string): Promise<string> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
  return row?.value ?? fallback ?? DEFAULT_SETTINGS[key] ?? '';
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
    [key, value, nowIso()]
  );
}

export async function setSettings(values: Record<string, string>): Promise<void> {
  const db = await getDatabase();
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    for (const [key, value] of Object.entries(values)) {
      await db.runAsync(
        'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
        [key, value, now]
      );
    }
  });
}

export function isTruthy(value: string | undefined): boolean {
  return value === '1' || value === 'true';
}
