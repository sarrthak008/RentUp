import { getDatabase } from '@/database';
import type { Site } from '@/types/models';
import { nowIso } from '@/utils/dates';
import { uuid } from '@/utils/uuid';
import { logAudit } from './audit.repository';

export type SiteInput = {
  customer_id: string;
  name: string;
  address?: string | null;
  contact_person?: string | null;
  contact_number?: string | null;
  notes?: string | null;
};

export async function listSites(customerId: string): Promise<Site[]> {
  const db = await getDatabase();
  return db.getAllAsync<Site>('SELECT * FROM sites WHERE customer_id = ? ORDER BY name COLLATE NOCASE', [
    customerId,
  ]);
}

export async function getSite(id: string): Promise<Site | null> {
  const db = await getDatabase();
  return db.getFirstAsync<Site>('SELECT * FROM sites WHERE id = ?', [id]);
}

export async function createSite(input: SiteInput): Promise<string> {
  const db = await getDatabase();
  const id = uuid();
  const now = nowIso();
  await db.runAsync(
    `INSERT INTO sites (id, customer_id, name, address, contact_person, contact_number, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.customer_id,
      input.name.trim(),
      input.address?.trim() || null,
      input.contact_person?.trim() || null,
      input.contact_number?.trim() || null,
      input.notes?.trim() || null,
      now,
      now,
    ]
  );
  await logAudit('create', 'site', id, { customer_id: input.customer_id, name: input.name });
  return id;
}

export async function updateSite(id: string, input: Omit<SiteInput, 'customer_id'>): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE sites SET name = ?, address = ?, contact_person = ?, contact_number = ?, notes = ?, updated_at = ? WHERE id = ?`,
    [
      input.name.trim(),
      input.address?.trim() || null,
      input.contact_person?.trim() || null,
      input.contact_number?.trim() || null,
      input.notes?.trim() || null,
      nowIso(),
      id,
    ]
  );
  await logAudit('update', 'site', id, { name: input.name });
}

export async function deleteSite(id: string): Promise<void> {
  const db = await getDatabase();
  const used = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM rentals WHERE site_id = ?', [id]);
  if ((used?.count ?? 0) > 0) throw new Error('This site is used by existing rentals and cannot be deleted.');
  await db.runAsync('DELETE FROM sites WHERE id = ?', [id]);
  await logAudit('delete', 'site', id);
}
