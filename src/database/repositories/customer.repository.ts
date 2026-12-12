import { getDatabase } from '@/database';
import type { Customer, Invoice, Payment, Rental, Site } from '@/types/models';
import { nowIso } from '@/utils/dates';
import { uuid } from '@/utils/uuid';
import { logAudit } from './audit.repository';

export type CustomerInput = {
  name: string;
  phone?: string | null;
  whatsapp?: string | null;
  address?: string | null;
  company_name?: string | null;
  gst_number?: string | null;
  notes?: string | null;
};

export async function listCustomers(options?: { search?: string; includeArchived?: boolean }): Promise<Customer[]> {
  const db = await getDatabase();
  const conditions = [options?.includeArchived ? '1=1' : 'c.archived = 0'];
  const params: string[] = [];
  if (options?.search?.trim()) {
    conditions.push('(c.name LIKE ? OR c.phone LIKE ? OR c.company_name LIKE ? OR c.whatsapp LIKE ?)');
    const term = `%${options.search.trim()}%`;
    params.push(term, term, term, term);
  }
  return db.getAllAsync<Customer>(
    `SELECT c.*,
      (SELECT COUNT(*) FROM sites s WHERE s.customer_id = c.id) as site_count,
      (SELECT COUNT(*) FROM rentals r WHERE r.customer_id = c.id AND r.status IN ('active','partially_returned')) as active_rentals,
      (SELECT COALESCE(SUM(i.balance),0) FROM invoices i WHERE i.customer_id = c.id AND i.status != 'cancelled') as outstanding
     FROM customers c
     WHERE ${conditions.join(' AND ')}
     ORDER BY c.name COLLATE NOCASE ASC LIMIT 500`,
    params
  );
}

export async function getCustomer(id: string): Promise<Customer | null> {
  const db = await getDatabase();
  return db.getFirstAsync<Customer>('SELECT * FROM customers WHERE id = ?', [id]);
}

export async function createCustomer(input: CustomerInput): Promise<string> {
  const db = await getDatabase();
  const id = uuid();
  const now = nowIso();
  await db.runAsync(
    `INSERT INTO customers (id, name, phone, whatsapp, address, company_name, gst_number, notes, archived, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    [
      id,
      input.name.trim(),
      input.phone?.trim() || null,
      input.whatsapp?.trim() || null,
      input.address?.trim() || null,
      input.company_name?.trim() || null,
      input.gst_number?.trim() || null,
      input.notes?.trim() || null,
      now,
      now,
    ]
  );
  await logAudit('create', 'customer', id, { name: input.name });
  return id;
}

export async function updateCustomer(id: string, input: CustomerInput): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE customers SET name = ?, phone = ?, whatsapp = ?, address = ?, company_name = ?,
      gst_number = ?, notes = ?, updated_at = ? WHERE id = ?`,
    [
      input.name.trim(),
      input.phone?.trim() || null,
      input.whatsapp?.trim() || null,
      input.address?.trim() || null,
      input.company_name?.trim() || null,
      input.gst_number?.trim() || null,
      input.notes?.trim() || null,
      nowIso(),
      id,
    ]
  );
  await logAudit('update', 'customer', id, { name: input.name });
}

export async function setCustomerArchived(id: string, archived: boolean): Promise<void> {
  const db = await getDatabase();
  if (archived) {
    const active = await db.getFirstAsync<{ count: number }>(
      "SELECT COUNT(*) as count FROM rentals WHERE customer_id = ? AND status IN ('active','partially_returned')",
      [id]
    );
    if ((active?.count ?? 0) > 0) throw new Error('This customer has active rentals and cannot be archived.');
  }
  await db.runAsync('UPDATE customers SET archived = ?, updated_at = ? WHERE id = ?', [
    archived ? 1 : 0,
    nowIso(),
    id,
  ]);
  await logAudit(archived ? 'archive' : 'restore', 'customer', id);
}

export async function getCustomerDetail(id: string): Promise<{
  customer: Customer;
  sites: Site[];
  activeRentals: Rental[];
  rentals: Rental[];
  invoices: Invoice[];
  payments: Payment[];
  outstanding: number;
} | null> {
  const db = await getDatabase();
  const customer = await getCustomer(id);
  if (!customer) return null;
  const sites = await db.getAllAsync<Site>('SELECT * FROM sites WHERE customer_id = ? ORDER BY name', [id]);
  const activeRentals = await db.getAllAsync<Rental>(
    "SELECT * FROM rentals WHERE customer_id = ? AND status IN ('active','partially_returned') ORDER BY start_date DESC",
    [id]
  );
  const rentals = await db.getAllAsync<Rental>(
    'SELECT * FROM rentals WHERE customer_id = ? ORDER BY created_at DESC LIMIT 20',
    [id]
  );
  const invoices = await db.getAllAsync<Invoice>(
    'SELECT * FROM invoices WHERE customer_id = ? ORDER BY issue_date DESC LIMIT 20',
    [id]
  );
  const payments = await db.getAllAsync<Payment>(
    'SELECT * FROM payments WHERE customer_id = ? ORDER BY payment_date DESC LIMIT 20',
    [id]
  );
  const balance = await db.getFirstAsync<{ outstanding: number }>(
    "SELECT COALESCE(SUM(balance),0) as outstanding FROM invoices WHERE customer_id = ? AND status != 'cancelled'",
    [id]
  );
  return {
    customer,
    sites,
    activeRentals,
    rentals,
    invoices,
    payments,
    outstanding: balance?.outstanding ?? 0,
  };
}

export async function getCustomerOptions(): Promise<{ id: string; name: string; phone: string | null }[]> {
  const db = await getDatabase();
  return db.getAllAsync(
    'SELECT id, name, phone FROM customers WHERE archived = 0 ORDER BY name COLLATE NOCASE ASC'
  );
}
