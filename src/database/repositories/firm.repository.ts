import { getDatabase } from '@/database';
import type { Firm } from '@/types/models';
import { nowIso } from '@/utils/dates';
import { uuid } from '@/utils/uuid';

export type FirmInput = Omit<Firm, 'id' | 'created_at' | 'updated_at'> & { id?: string };

export async function getFirm(): Promise<Firm | null> {
  const db = await getDatabase();
  return db.getFirstAsync<Firm>('SELECT * FROM firms ORDER BY created_at ASC LIMIT 1');
}

export async function saveFirm(input: FirmInput): Promise<Firm> {
  const db = await getDatabase();
  const now = nowIso();
  const existing = input.id
    ? await db.getFirstAsync<Firm>('SELECT * FROM firms WHERE id = ?', [input.id])
    : await getFirm();

  if (existing) {
    await db.runAsync(
      `UPDATE firms SET
        name = ?, owner_name = ?, mobile = ?, whatsapp = ?, address = ?, city = ?, state = ?,
        pincode = ?, logo_uri = ?, gst_number = ?, email = ?, invoice_prefix = ?, financial_year = ?,
        updated_at = ?
      WHERE id = ?`,
      [
        input.name,
        input.owner_name || null,
        input.mobile || null,
        input.whatsapp || null,
        input.address || null,
        input.city || null,
        input.state || null,
        input.pincode || null,
        input.logo_uri || null,
        input.gst_number || null,
        input.email || null,
        input.invoice_prefix || 'INV',
        input.financial_year || null,
        now,
        existing.id,
      ]
    );
    return (await db.getFirstAsync<Firm>('SELECT * FROM firms WHERE id = ?', [existing.id]))!;
  }

  const id = input.id ?? uuid();
  await db.runAsync(
    `INSERT INTO firms (
      id, name, owner_name, mobile, whatsapp, address, city, state, pincode, logo_uri,
      gst_number, email, invoice_prefix, financial_year, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.name,
      input.owner_name || null,
      input.mobile || null,
      input.whatsapp || null,
      input.address || null,
      input.city || null,
      input.state || null,
      input.pincode || null,
      input.logo_uri || null,
      input.gst_number || null,
      input.email || null,
      input.invoice_prefix || 'INV',
      input.financial_year || null,
      now,
      now,
    ]
  );
  return (await db.getFirstAsync<Firm>('SELECT * FROM firms WHERE id = ?', [id]))!;
}

export async function hasFirm(): Promise<boolean> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM firms');
  return (row?.count ?? 0) > 0;
}
