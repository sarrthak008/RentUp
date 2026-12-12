import { getDatabase } from '@/database';
import type { Customer, Firm, Invoice, InvoiceItem, Payment, Rental, Site } from '@/types/models';
import { nowIso, todayIso } from '@/utils/dates';
import { resolveInvoiceStatus } from '@/services/calculations';

export type InvoiceFilter = 'all' | 'pending' | 'partial' | 'paid' | 'overdue' | 'cancelled';

export type InvoiceDetail = {
  invoice: Invoice;
  items: InvoiceItem[];
  customer: Customer;
  firm: Firm | null;
  rental: Rental | null;
  site: Site | null;
  payments: Payment[];
};

export async function refreshOverdueInvoices(): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE invoices SET status = 'overdue', updated_at = ?
     WHERE status IN ('pending','partial') AND balance > 0 AND due_date IS NOT NULL AND date(due_date) < date(?)`,
    [nowIso(), todayIso()]
  );
}

export async function listInvoices(options?: {
  filter?: InvoiceFilter;
  search?: string;
  customerId?: string;
  limit?: number;
}): Promise<Invoice[]> {
  const db = await getDatabase();
  const conditions: string[] = [];
  const params: (string | number)[] = [];
  const filter = options?.filter ?? 'all';
  if (filter !== 'all') {
    conditions.push('i.status = ?');
    params.push(filter);
  }
  if (options?.customerId) {
    conditions.push('i.customer_id = ?');
    params.push(options.customerId);
  }
  if (options?.search?.trim()) {
    conditions.push('(i.invoice_number LIKE ? OR c.name LIKE ? OR c.phone LIKE ?)');
    const term = `%${options.search.trim()}%`;
    params.push(term, term, term);
  }
  return db.getAllAsync<Invoice>(
    `SELECT i.*, c.name as customer_name, c.phone as customer_phone,
      CASE WHEN i.rental_id IS NULL THEN 'Machine rental' ELSE 'Equipment rental' END as invoice_type
     FROM invoices i JOIN customers c ON c.id = i.customer_id
     WHERE ${conditions.length ? conditions.join(' AND ') : '1=1'}
     ORDER BY i.issue_date DESC, i.created_at DESC LIMIT ?`,
    [...params, options?.limit ?? 500]
  );
}

export async function getInvoiceDetail(id: string): Promise<InvoiceDetail | null> {
  const db = await getDatabase();
  const invoice = await db.getFirstAsync<Invoice & { invoice_type?: string }>(
    'SELECT * FROM invoices WHERE id = ?',
    [id]
  );
  if (!invoice) return null;
  const customer = (await db.getFirstAsync<Customer>('SELECT * FROM customers WHERE id = ?', [
    invoice.customer_id,
  ]))!;
  const items = await db.getAllAsync<InvoiceItem>(
    'SELECT * FROM invoice_items WHERE invoice_id = ? ORDER BY created_at ASC',
    [id]
  );
  const firm = await db.getFirstAsync<Firm>('SELECT * FROM firms ORDER BY created_at ASC LIMIT 1');
  const rental = invoice.rental_id
    ? await db.getFirstAsync<Rental>('SELECT * FROM rentals WHERE id = ?', [invoice.rental_id])
    : null;
  const site = rental?.site_id
    ? await db.getFirstAsync<Site>('SELECT * FROM sites WHERE id = ?', [rental.site_id])
    : null;
  const payments = await db.getAllAsync<Payment>(
    'SELECT * FROM payments WHERE invoice_id = ? ORDER BY payment_date ASC',
    [id]
  );
  return { invoice, items, customer, firm, rental, site, payments };
}

export async function getInvoiceById(id: string): Promise<Invoice | null> {
  const db = await getDatabase();
  return db.getFirstAsync<Invoice>('SELECT * FROM invoices WHERE id = ?', [id]);
}

export async function getInvoicePayments(invoiceId: string): Promise<Payment[]> {
  const db = await getDatabase();
  return db.getAllAsync<Payment>('SELECT * FROM payments WHERE invoice_id = ? ORDER BY payment_date DESC', [
    invoiceId,
  ]);
}

export async function cancelStandaloneInvoice(invoiceId: string, reason: string): Promise<void> {
  const db = await getDatabase();
  const invoice = await db.getFirstAsync<Invoice>('SELECT * FROM invoices WHERE id = ?', [invoiceId]);
  if (!invoice) throw new Error('Invoice not found.');
  if (invoice.rental_id) throw new Error('Cancel the rental instead so stock is restored.');
  if (invoice.amount_paid > 0) throw new Error('Refund payments before cancelling this invoice.');
  await db.runAsync(
    "UPDATE invoices SET status = 'cancelled', balance = 0, notes = ?, updated_at = ? WHERE id = ?",
    [reason, nowIso(), invoiceId]
  );
}

export function invoiceDisplayStatus(invoice: Invoice): Invoice['status'] {
  return resolveInvoiceStatus(invoice.total, invoice.amount_paid, invoice.due_date);
}
