import { getDatabase } from '@/database';
import type { Customer, Firm, Invoice, Payment, PaymentMode, Rental } from '@/types/models';
import { nowIso } from '@/utils/dates';
import { uuid } from '@/utils/uuid';
import {
  accountForPaymentMode,
  nextDocumentNumber,
  resolveInvoiceStatus,
} from '@/services/calculations';
import { logAudit } from './audit.repository';

export type RecordPaymentInput = {
  invoice_id: string;
  amount: number;
  payment_date: string;
  mode: PaymentMode;
  reference?: string | null;
  notes?: string | null;
};

export async function recordPayment(input: RecordPaymentInput): Promise<string> {
  if (!Number.isInteger(input.amount) || input.amount <= 0) {
    throw new Error('Enter a valid payment amount.');
  }
  const db = await getDatabase();
  const now = nowIso();
  const paymentId = uuid();
  let receiptNumber = '';

  await db.withTransactionAsync(async () => {
    const invoice = await db.getFirstAsync<Invoice>('SELECT * FROM invoices WHERE id = ?', [
      input.invoice_id,
    ]);
    if (!invoice) throw new Error('Invoice not found.');
    if (invoice.status === 'cancelled') throw new Error('Cannot record a payment against a cancelled invoice.');
    if (input.amount > invoice.balance) {
      throw new Error(
        `Payment exceeds the outstanding balance of ₹${(invoice.balance / 100).toFixed(2)}. ` +
          'Record a smaller amount.'
      );
    }
    const year = new Date(input.payment_date).getFullYear() || new Date().getFullYear();
    const existing = await db.getAllAsync<{ receipt_number: string }>(
      'SELECT receipt_number FROM payments WHERE receipt_number LIKE ?',
      [`RCPT-${year}-%`]
    );
    receiptNumber = nextDocumentNumber(
      'RCPT',
      year,
      existing.map((row) => row.receipt_number)
    );

    await db.runAsync(
      `INSERT INTO payments (id, receipt_number, customer_id, rental_id, invoice_id, amount, payment_date,
        mode, reference, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        paymentId,
        receiptNumber,
        invoice.customer_id,
        invoice.rental_id,
        invoice.id,
        input.amount,
        input.payment_date,
        input.mode,
        input.reference?.trim() || null,
        input.notes?.trim() || null,
        now,
      ]
    );

    const newPaid = invoice.amount_paid + input.amount;
    const newBalance = Math.max(0, invoice.total - newPaid);
    const status = resolveInvoiceStatus(invoice.total, newPaid, invoice.due_date);
    await db.runAsync(
      'UPDATE invoices SET amount_paid = ?, balance = ?, status = ?, updated_at = ? WHERE id = ?',
      [newPaid, newBalance, status, now, invoice.id]
    );

    await db.runAsync(
      `INSERT INTO financial_transactions (id, type, account, amount, payment_mode, category, description,
        reference_type, reference_id, transaction_date, created_at)
       VALUES (?, 'income', ?, ?, ?, 'Rental payment', ?, 'payment', ?, ?, ?)`,
      [
        uuid(),
        accountForPaymentMode(input.mode),
        input.amount,
        input.mode,
        `Payment for ${invoice.invoice_number}`,
        paymentId,
        input.payment_date,
        now,
      ]
    );

    await logAudit('payment', 'invoice', invoice.id, {
      receipt_number: receiptNumber,
      amount: input.amount,
      balance: newBalance,
    });
  });

  return paymentId;
}

export async function listPayments(options?: {
  search?: string;
  from?: string;
  to?: string;
  customerId?: string;
  limit?: number;
}): Promise<Payment[]> {
  const db = await getDatabase();
  const conditions: string[] = [];
  const params: (string | number)[] = [];
  if (options?.from) {
    conditions.push('date(p.payment_date) >= date(?)');
    params.push(options.from);
  }
  if (options?.to) {
    conditions.push('date(p.payment_date) <= date(?)');
    params.push(options.to);
  }
  if (options?.customerId) {
    conditions.push('p.customer_id = ?');
    params.push(options.customerId);
  }
  if (options?.search?.trim()) {
    conditions.push('(p.receipt_number LIKE ? OR c.name LIKE ? OR i.invoice_number LIKE ? OR p.reference LIKE ?)');
    const term = `%${options.search.trim()}%`;
    params.push(term, term, term, term);
  }
  return db.getAllAsync<Payment>(
    `SELECT p.*, c.name as customer_name, i.invoice_number, r.rental_number
     FROM payments p
     JOIN customers c ON c.id = p.customer_id
     LEFT JOIN invoices i ON i.id = p.invoice_id
     LEFT JOIN rentals r ON r.id = p.rental_id
     WHERE ${conditions.length ? conditions.join(' AND ') : '1=1'}
     ORDER BY p.payment_date DESC, p.created_at DESC LIMIT ?`,
    [...params, options?.limit ?? 500]
  );
}

export type PaymentDetail = {
  payment: Payment;
  customer: Customer;
  invoice: Invoice | null;
  rental: Rental | null;
  firm: Firm | null;
};

export async function getPaymentDetail(id: string): Promise<PaymentDetail | null> {
  const db = await getDatabase();
  const payment = await db.getFirstAsync<Payment>('SELECT * FROM payments WHERE id = ?', [id]);
  if (!payment) return null;
  const customer = (await db.getFirstAsync<Customer>('SELECT * FROM customers WHERE id = ?', [
    payment.customer_id,
  ]))!;
  const invoice = payment.invoice_id
    ? await db.getFirstAsync<Invoice>('SELECT * FROM invoices WHERE id = ?', [payment.invoice_id])
    : null;
  const rental = payment.rental_id
    ? await db.getFirstAsync<Rental>('SELECT * FROM rentals WHERE id = ?', [payment.rental_id])
    : null;
  const firm = await db.getFirstAsync<Firm>('SELECT * FROM firms ORDER BY created_at ASC LIMIT 1');
  return { payment, customer, invoice, rental, firm };
}

export async function listUnpaidInvoicesForCustomer(customerId?: string): Promise<Invoice[]> {
  const db = await getDatabase();
  const params: string[] = [];
  let condition = "i.balance > 0 AND i.status != 'cancelled'";
  if (customerId) {
    condition += ' AND i.customer_id = ?';
    params.push(customerId);
  }
  return db.getAllAsync<Invoice>(
    `SELECT i.*, c.name as customer_name FROM invoices i
     JOIN customers c ON c.id = i.customer_id WHERE ${condition}
     ORDER BY i.issue_date DESC`,
    params
  );
}
