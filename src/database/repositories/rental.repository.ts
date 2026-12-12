import { getDatabase } from '@/database';
import type {
  BillingType,
  Customer,
  Invoice,
  InvoiceItem,
  Item,
  Payment,
  PaymentMode,
  Rental,
  RentalItem,
  RentalStatus,
  ReturnBatch,
  ReturnLine,
  Site,
} from '@/types/models';
import { addDaysIso, nowIso, toDate } from '@/utils/dates';
import { uuid } from '@/utils/uuid';
import {
  accountForPaymentMode,
  billingUnits,
  invoiceTotals,
  lineTotal as calculateLineTotal,
  nextDocumentNumber,
  rentalStatusFromItems,
  resolveInvoiceStatus,
  validateReturnQuantities,
} from '@/services/calculations';
import { logAudit } from './audit.repository';
import { getSettings } from './settings.repository';
import { getFirm } from './firm.repository';

export type CreateRentalInput = {
  customer_id: string;
  site_id?: string | null;
  start_date: string;
  expected_return_date?: string | null;
  billing_type: BillingType;
  notes?: string | null;
  advance_paid: number;
  advance_mode: PaymentMode;
  due_date?: string | null;
  items: {
    item_id: string;
    quantity: number;
    rate: number;
    billing_type: BillingType;
  }[];
};

export type RentalFilter = 'active' | 'returned' | 'all';

export type RentalDetail = {
  rental: Rental;
  customer: Customer;
  site: Site | null;
  items: RentalItem[];
  invoice: Invoice | null;
  invoiceItems: InvoiceItem[];
  payments: Payment[];
  returns: (ReturnBatch & { items: ReturnLine[] })[];
};

async function findExistingNumbers(table: 'rentals' | 'invoices' | 'payments', column: string, pattern: string) {
  const db = await getDatabase();
  const rows = await db.getAllAsync<Record<string, string>>(
    `SELECT ${column} FROM ${table} WHERE ${column} LIKE ?`,
    [pattern]
  );
  return rows.map((row) => row[column]);
}

export async function listRentals(options?: {
  filter?: RentalFilter;
  search?: string;
  customerId?: string;
}): Promise<Rental[]> {
  const db = await getDatabase();
  const filter = options?.filter ?? 'all';
  const conditions: string[] = [];
  const params: (string | number)[] = [];
  if (filter === 'active') {
    conditions.push("r.status IN ('active','partially_returned')");
  } else if (filter === 'returned') {
    conditions.push("r.status = 'returned'");
  }
  if (options?.customerId) {
    conditions.push('r.customer_id = ?');
    params.push(options.customerId);
  }
  if (options?.search?.trim()) {
    conditions.push(`(r.rental_number LIKE ? OR c.name LIKE ? OR c.phone LIKE ? OR s.name LIKE ?
      OR EXISTS (SELECT 1 FROM rental_items ri WHERE ri.rental_id = r.id AND ri.item_name LIKE ?))`);
    const term = `%${options.search.trim()}%`;
    params.push(term, term, term, term, term);
  }
  return db.getAllAsync<Rental>(
    `SELECT r.*, c.name as customer_name, c.phone as customer_phone, s.name as site_name,
      i.invoice_number, i.total as invoice_total, i.balance as invoice_balance,
      CASE WHEN i.status IS NOT NULL AND i.status != 'cancelled' AND i.balance > 0
        AND i.due_date IS NOT NULL AND date(i.due_date) < date('now') THEN 'overdue'
        ELSE i.status END as invoice_status,
      (SELECT COALESCE(SUM(ri.quantity - ri.returned_quantity - ri.damaged_quantity - ri.missing_quantity),0)
        FROM rental_items ri WHERE ri.rental_id = r.id) as remaining_quantity
     FROM rentals r
     JOIN customers c ON c.id = r.customer_id
     LEFT JOIN sites s ON s.id = r.site_id
     LEFT JOIN invoices i ON i.rental_id = r.id
     WHERE ${conditions.length ? conditions.join(' AND ') : '1=1'}
     ORDER BY r.created_at DESC LIMIT 500`,
    params
  );
}

export async function getRentalDetail(id: string): Promise<RentalDetail | null> {
  const db = await getDatabase();
  const rental = await db.getFirstAsync<Rental>(
    `SELECT r.*, c.name as customer_name, c.phone as customer_phone, s.name as site_name
     FROM rentals r JOIN customers c ON c.id = r.customer_id
     LEFT JOIN sites s ON s.id = r.site_id WHERE r.id = ?`,
    [id]
  );
  if (!rental) return null;
  const customer = (await db.getFirstAsync<Customer>('SELECT * FROM customers WHERE id = ?', [
    rental.customer_id,
  ]))!;
  const site = rental.site_id
    ? await db.getFirstAsync<Site>('SELECT * FROM sites WHERE id = ?', [rental.site_id])
    : null;
  const items = await db.getAllAsync<RentalItem>(
    'SELECT * FROM rental_items WHERE rental_id = ? ORDER BY created_at ASC',
    [id]
  );
  const invoice = await db.getFirstAsync<Invoice>('SELECT * FROM invoices WHERE rental_id = ?', [id]);
  const invoiceItems = invoice
    ? await db.getAllAsync<InvoiceItem>('SELECT * FROM invoice_items WHERE invoice_id = ?', [invoice.id])
    : [];
  const payments = await db.getAllAsync<Payment>(
    'SELECT * FROM payments WHERE rental_id = ? OR invoice_id = ? ORDER BY payment_date DESC',
    [id, invoice?.id ?? '']
  );
  const returnRows = await db.getAllAsync<ReturnBatch>(
    'SELECT * FROM returns WHERE rental_id = ? ORDER BY return_date DESC, created_at DESC',
    [id]
  );
  const returns = [];
  for (const batch of returnRows) {
    const lines = await db.getAllAsync<ReturnLine>(
      `SELECT ri.*, i.name as item_name FROM return_items ri
       JOIN items i ON i.id = ri.item_id WHERE ri.return_id = ?`,
      [batch.id]
    );
    returns.push({ ...batch, items: lines });
  }
  return { rental, customer, site, items, invoice, invoiceItems, payments, returns };
}

export async function createRental(input: CreateRentalInput): Promise<string> {
  if (!input.items.length) throw new Error('Add at least one item to the rental.');
  const db = await getDatabase();
  const settings = await getSettings();
  const firm = await getFirm();
  const now = nowIso();
  const startDate = toDate(input.start_date) ?? new Date();
  const year = startDate.getFullYear();
  const taxRate = Math.max(0, Number.parseFloat(settings.tax_rate) || 0);
  const dueDays = Number.parseInt(settings.invoice_due_days, 10) || 7;
  const dueDate = input.due_date || addDaysIso(dueDays, startDate);
  const rentalId = uuid();
  const advance = Math.max(0, Math.round(input.advance_paid));

  let rentalNumber = '';
  let invoiceId = '';
  let invoiceNumber = '';
  let total = 0;
  let subtotal = 0;
  let tax = 0;

  await db.withTransactionAsync(async () => {
    const customer = await db.getFirstAsync<Customer>('SELECT * FROM customers WHERE id = ?', [
      input.customer_id,
    ]);
    if (!customer) throw new Error('Select a valid customer.');
    if (input.site_id) {
      const site = await db.getFirstAsync<Site>('SELECT * FROM sites WHERE id = ? AND customer_id = ?', [
        input.site_id,
        input.customer_id,
      ]);
      if (!site) throw new Error('The selected site does not belong to this customer.');
    }

    const existingRentals = await findExistingNumbers('rentals', 'rental_number', `RNT-${year}-%`);
    rentalNumber = nextDocumentNumber('RNT', year, existingRentals);

    const computedLines: {
      item: Item;
      quantity: number;
      rate: number;
      billing_type: BillingType;
      units: number;
      line_total: number;
    }[] = [];

    for (const line of input.items) {
      const item = await db.getFirstAsync<Item>('SELECT * FROM items WHERE id = ? AND archived = 0', [
        line.item_id,
      ]);
      if (!item) throw new Error('One of the selected items is no longer available.');
      if (!Number.isInteger(line.quantity) || line.quantity <= 0) {
        throw new Error(`Enter a valid quantity for ${item.name}.`);
      }
      if (line.quantity > item.available_stock) {
        throw new Error(`Only ${item.available_stock} ${item.unit} of ${item.name} available.`);
      }
      if (line.rate < 0) throw new Error('Rental rate cannot be negative.');
      const units = billingUnits(input.start_date, input.expected_return_date, line.billing_type);
      computedLines.push({
        item,
        quantity: line.quantity,
        rate: Math.round(line.rate),
        billing_type: line.billing_type,
        units,
        line_total: calculateLineTotal(line.rate, line.quantity, units),
      });
    }

    const existingInvoices = await findExistingNumbers(
      'invoices',
      'invoice_number',
      `${(firm?.invoice_prefix || 'INV').toUpperCase()}-${year}-%`
    );
    invoiceNumber = nextDocumentNumber(firm?.invoice_prefix || 'INV', year, existingInvoices);
    subtotal = computedLines.reduce((sum, line) => sum + line.line_total, 0);
    const totals = invoiceTotals(subtotal, taxRate);
    tax = totals.tax;
    total = totals.total;
    if (advance > total) throw new Error('Advance payment cannot exceed the invoice total.');
    invoiceId = uuid();

    await db.runAsync(
      `INSERT INTO rentals (id, rental_number, customer_id, site_id, status, start_date, expected_return_date,
        billing_type, notes, advance_paid, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, ?)`,
      [
        rentalId,
        rentalNumber,
        input.customer_id,
        input.site_id || null,
        input.start_date,
        input.expected_return_date || null,
        input.billing_type,
        input.notes?.trim() || null,
        advance,
        now,
        now,
      ]
    );

    for (const line of computedLines) {
      const rentalItemId = uuid();
      await db.runAsync(
        `INSERT INTO rental_items (id, rental_id, item_id, item_name, unit, quantity, returned_quantity,
          damaged_quantity, missing_quantity, rate, billing_type, units, line_total, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0, ?, ?, ?, ?, ?)`,
        [
          rentalItemId,
          rentalId,
          line.item.id,
          line.item.name,
          line.item.unit,
          line.quantity,
          line.rate,
          line.billing_type,
          line.units,
          line.line_total,
          now,
        ]
      );
      const result = await db.runAsync(
        `UPDATE items SET available_stock = available_stock - ?, rented_stock = rented_stock + ?, updated_at = ?
         WHERE id = ? AND available_stock >= ?`,
        [line.quantity, line.quantity, now, line.item.id, line.quantity]
      );
      if (result.changes !== 1) {
        throw new Error(`Stock for ${line.item.name} changed. Refresh and try again.`);
      }
      await db.runAsync(
        `INSERT INTO stock_transactions (id, item_id, type, quantity, unit_cost, reference_type, reference_id, notes, created_at)
         VALUES (?, ?, 'rental_issue', ?, NULL, 'rental', ?, ?, ?)`,
        [uuid(), line.item.id, line.quantity, rentalId, `Issued on ${rentalNumber}`, now]
      );
      await db.runAsync(
        `INSERT INTO equipment_movements (id, rental_id, rental_item_id, item_id, type, quantity, notes, created_at)
         VALUES (?, ?, ?, ?, 'issue', ?, ?, ?)`,
        [uuid(), rentalId, rentalItemId, line.item.id, line.quantity, rentalNumber, now]
      );
    }

    const status = resolveInvoiceStatus(total, advance, dueDate);
    await db.runAsync(
      `INSERT INTO invoices (id, invoice_number, rental_id, customer_id, issue_date, due_date, subtotal,
        tax_rate, tax_amount, total, amount_paid, balance, status, terms, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        invoiceId,
        invoiceNumber,
        rentalId,
        input.customer_id,
        input.start_date,
        dueDate,
        subtotal,
        taxRate,
        tax,
        total,
        advance,
        total - advance,
        status,
        settings.invoice_terms || null,
        input.notes?.trim() || null,
        now,
        now,
      ]
    );

    for (const line of computedLines) {
      await db.runAsync(
        `INSERT INTO invoice_items (id, invoice_id, item_id, description, quantity, rate, units, amount, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          uuid(),
          invoiceId,
          line.item.id,
          `${line.item.name} (${line.billing_type})`,
          line.quantity,
          line.rate,
          line.units,
          line.line_total,
          now,
        ]
      );
    }

    if (advance > 0) {
      const existingReceipts = await findExistingNumbers('payments', 'receipt_number', `RCPT-${year}-%`);
      const receiptNumber = nextDocumentNumber('RCPT', year, existingReceipts);
      const account = accountForPaymentMode(input.advance_mode);
      const advancePaymentId = uuid();
      await db.runAsync(
        `INSERT INTO payments (id, receipt_number, customer_id, rental_id, invoice_id, amount, payment_date,
          mode, reference, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 'Advance payment', ?)`,
        [
          advancePaymentId,
          receiptNumber,
          input.customer_id,
          rentalId,
          invoiceId,
          advance,
          input.start_date,
          input.advance_mode,
          now,
        ]
      );
      await db.runAsync(
        `INSERT INTO financial_transactions (id, type, account, amount, payment_mode, category, description,
          reference_type, reference_id, transaction_date, created_at)
         VALUES (?, 'income', ?, ?, ?, 'Rental advance', ?, 'payment', ?, ?, ?)`,
        [
          uuid(),
          account,
          advance,
          input.advance_mode,
          `Advance for ${invoiceNumber}`,
          advancePaymentId,
          input.start_date,
          now,
        ]
      );
    }

    await logAudit('create', 'rental', rentalId, {
      rental_number: rentalNumber,
      invoice_number: invoiceNumber,
      total,
      advance,
    });
  });

  return rentalId;
}

export async function recordReturn(
  rentalId: string,
  returnDate: string,
  lines: { rental_item_id: string; returned: number; damaged: number; missing: number }[],
  notes?: string
): Promise<string> {
  const db = await getDatabase();
  const now = nowIso();
  const returnId = uuid();

  await db.withTransactionAsync(async () => {
    const rental = await db.getFirstAsync<Rental>('SELECT * FROM rentals WHERE id = ?', [rentalId]);
    if (!rental) throw new Error('Rental not found.');
    if (rental.status === 'returned') throw new Error('This rental is already fully returned.');
    if (rental.status === 'cancelled') throw new Error('This rental was cancelled.');
    const rentalItems = await db.getAllAsync<RentalItem>('SELECT * FROM rental_items WHERE rental_id = ?', [
      rentalId,
    ]);
    const filtered = lines.filter((line) => line.returned + line.damaged + line.missing > 0);
    if (!filtered.length) throw new Error('Enter at least one returned, damaged or missing quantity.');

    await db.runAsync(
      'INSERT INTO returns (id, rental_id, customer_id, return_date, notes, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [returnId, rentalId, rental.customer_id, returnDate, notes?.trim() || null, now]
    );

    for (const line of filtered) {
      const rentalItem = rentalItems.find((item) => item.id === line.rental_item_id);
      if (!rentalItem) throw new Error('Return line does not belong to this rental.');
      const remaining =
        rentalItem.quantity -
        rentalItem.returned_quantity -
        rentalItem.damaged_quantity -
        rentalItem.missing_quantity;
      const check = validateReturnQuantities(remaining, line.returned, line.damaged, line.missing);
      if (!check.ok) throw new Error(`${rentalItem.item_name}: ${check.error}`);

      const item = await db.getFirstAsync<Item>('SELECT * FROM items WHERE id = ?', [rentalItem.item_id]);
      if (!item) throw new Error(`${rentalItem.item_name} could not be found.`);
      const accounted = line.returned + line.damaged + line.missing;
      if (item.rented_stock < accounted) {
        throw new Error(`Inventory for ${item.name} is inconsistent. Please review stock.`);
      }

      await db.runAsync(
        `UPDATE rental_items SET returned_quantity = returned_quantity + ?, damaged_quantity = damaged_quantity + ?,
          missing_quantity = missing_quantity + ? WHERE id = ?`,
        [line.returned, line.damaged, line.missing, rentalItem.id]
      );
      await db.runAsync(
        `UPDATE items SET rented_stock = rented_stock - ?, available_stock = available_stock + ?,
          damaged_stock = damaged_stock + ?, missing_stock = missing_stock + ?, updated_at = ? WHERE id = ?`,
        [accounted, line.returned, line.damaged, line.missing, now, item.id]
      );
      await db.runAsync(
        `INSERT INTO return_items (id, return_id, rental_item_id, item_id, returned_quantity, damaged_quantity, missing_quantity)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [uuid(), returnId, rentalItem.id, item.id, line.returned, line.damaged, line.missing]
      );

      if (line.returned > 0) {
        await db.runAsync(
          `INSERT INTO stock_transactions (id, item_id, type, quantity, unit_cost, reference_type, reference_id, notes, created_at)
           VALUES (?, ?, 'rental_return', ?, NULL, 'return', ?, ?, ?)`,
          [uuid(), item.id, line.returned, returnId, `Returned from ${rental.rental_number}`, now]
        );
      }
      if (line.damaged > 0) {
        await db.runAsync(
          `INSERT INTO stock_transactions (id, item_id, type, quantity, unit_cost, reference_type, reference_id, notes, created_at)
           VALUES (?, ?, 'damage', ?, NULL, 'return', ?, ?, ?)`,
          [uuid(), item.id, line.damaged, returnId, `Damaged on ${rental.rental_number}`, now]
        );
      }
      if (line.missing > 0) {
        await db.runAsync(
          `INSERT INTO stock_transactions (id, item_id, type, quantity, unit_cost, reference_type, reference_id, notes, created_at)
           VALUES (?, ?, 'missing', ?, NULL, 'return', ?, ?, ?)`,
          [uuid(), item.id, line.missing, returnId, `Missing from ${rental.rental_number}`, now]
        );
      }
      const movementType = line.returned > 0 ? 'return' : line.damaged > 0 ? 'damage' : 'missing';
      await db.runAsync(
        `INSERT INTO equipment_movements (id, rental_id, rental_item_id, item_id, type, quantity, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          uuid(),
          rentalId,
          rentalItem.id,
          item.id,
          movementType,
          accounted,
          `Return batch ${returnId}`,
          now,
        ]
      );
    }

    const updatedItems = await db.getAllAsync<RentalItem>(
      'SELECT * FROM rental_items WHERE rental_id = ?',
      [rentalId]
    );
    const newStatus: RentalStatus = rentalStatusFromItems(updatedItems);
    await db.runAsync('UPDATE rentals SET status = ?, updated_at = ? WHERE id = ?', [
      newStatus,
      now,
      rentalId,
    ]);
    await logAudit('return', 'rental', rentalId, {
      return_id: returnId,
      status: newStatus,
      lines: filtered.length,
    });
  });

  return returnId;
}

export async function cancelRental(rentalId: string): Promise<void> {
  const db = await getDatabase();
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    const rental = await db.getFirstAsync<Rental>('SELECT * FROM rentals WHERE id = ?', [rentalId]);
    if (!rental) throw new Error('Rental not found.');
    if (rental.status === 'cancelled') throw new Error('Rental is already cancelled.');
    if (rental.status !== 'active') throw new Error('Only rentals with no returns can be cancelled.');

    const items = await db.getAllAsync<RentalItem>('SELECT * FROM rental_items WHERE rental_id = ?', [rentalId]);
    for (const line of items) {
      await db.runAsync(
        `UPDATE items SET rented_stock = rented_stock - ?, available_stock = available_stock + ?, updated_at = ? WHERE id = ?`,
        [line.quantity, line.quantity, now, line.item_id]
      );
      await db.runAsync(
        `INSERT INTO stock_transactions (id, item_id, type, quantity, unit_cost, reference_type, reference_id, notes, created_at)
         VALUES (?, ?, 'adjustment', ?, NULL, 'rental_cancel', ?, ?, ?)`,
        [uuid(), line.item_id, line.quantity, rentalId, `Cancelled ${rental.rental_number}`, now]
      );
    }

    const invoice = await db.getFirstAsync<Invoice>('SELECT * FROM invoices WHERE rental_id = ?', [rentalId]);
    if (invoice) {
      const payments = await db.getAllAsync<Payment>('SELECT * FROM payments WHERE invoice_id = ?', [invoice.id]);
      for (const payment of payments) {
        await db.runAsync(
          `INSERT INTO financial_transactions (id, type, account, amount, payment_mode, category, description,
            reference_type, reference_id, transaction_date, created_at)
           VALUES (?, 'refund', ?, ?, ?, 'Rental cancellation refund', ?, 'payment', ?, ?, ?)`,
          [
            uuid(),
            accountForPaymentMode(payment.mode),
            payment.amount,
            payment.mode,
            `Refund for ${invoice.invoice_number}`,
            payment.id,
            now.slice(0, 10),
            now,
          ]
        );
      }
      await db.runAsync(
        "UPDATE invoices SET status = 'cancelled', balance = 0, updated_at = ? WHERE id = ?",
        [now, invoice.id]
      );
    }
    await db.runAsync("UPDATE rentals SET status = 'cancelled', updated_at = ? WHERE id = ?", [now, rentalId]);
    await logAudit('cancel', 'rental', rentalId, { rental_number: rental.rental_number });
  });
}
