import { getDatabase } from '@/database';
import type { Expense, LedgerAccount, PaymentMode } from '@/types/models';
import { nowIso } from '@/utils/dates';
import { uuid } from '@/utils/uuid';
import { logAudit } from './audit.repository';

export const EXPENSE_CATEGORIES = [
  'Transport',
  'Machine repair',
  'Fuel',
  'Staff expenses',
  'Maintenance',
  'Spare parts',
  'Office',
  'Other',
] as const;

export type ExpenseInput = {
  category: string;
  description: string;
  amount: number;
  expense_date: string;
  mode: PaymentMode;
  account: LedgerAccount;
  notes?: string | null;
  receipt_uri?: string | null;
};

export async function createExpense(input: ExpenseInput): Promise<string> {
  if (!Number.isInteger(input.amount) || input.amount <= 0) throw new Error('Enter a valid expense amount.');
  const db = await getDatabase();
  const id = uuid();
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO expenses (id, category, description, amount, expense_date, mode, account, notes,
        receipt_uri, voided, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      [
        id,
        input.category.trim(),
        input.description.trim(),
        input.amount,
        input.expense_date,
        input.mode,
        input.account,
        input.notes?.trim() || null,
        input.receipt_uri || null,
        now,
      ]
    );
    await db.runAsync(
      `INSERT INTO financial_transactions (id, type, account, amount, payment_mode, category, description,
        reference_type, reference_id, transaction_date, created_at)
       VALUES (?, 'expense', ?, ?, ?, ?, ?, 'expense', ?, ?, ?)`,
      [
        uuid(),
        input.account,
        input.amount,
        input.mode,
        input.category.trim(),
        input.description.trim(),
        id,
        input.expense_date,
        now,
      ]
    );
  });
  await logAudit('create', 'expense', id, { amount: input.amount, category: input.category });
  return id;
}

export async function listExpenses(options?: {
  search?: string;
  from?: string;
  to?: string;
  category?: string;
  limit?: number;
}): Promise<Expense[]> {
  const db = await getDatabase();
  const conditions = ['e.voided = 0'];
  const params: (string | number)[] = [];
  if (options?.from) {
    conditions.push('date(e.expense_date) >= date(?)');
    params.push(options.from);
  }
  if (options?.to) {
    conditions.push('date(e.expense_date) <= date(?)');
    params.push(options.to);
  }
  if (options?.category) {
    conditions.push('e.category = ?');
    params.push(options.category);
  }
  if (options?.search?.trim()) {
    conditions.push('(e.description LIKE ? OR e.category LIKE ? OR e.notes LIKE ?)');
    const term = `%${options.search.trim()}%`;
    params.push(term, term, term);
  }
  return db.getAllAsync<Expense>(
    `SELECT * FROM expenses e WHERE ${conditions.join(' AND ')}
     ORDER BY e.expense_date DESC, e.created_at DESC LIMIT ?`,
    [...params, options?.limit ?? 500]
  );
}

export async function getExpense(id: string): Promise<Expense | null> {
  const db = await getDatabase();
  return db.getFirstAsync<Expense>('SELECT * FROM expenses WHERE id = ?', [id]);
}

export async function voidExpense(id: string, reason: string): Promise<void> {
  const db = await getDatabase();
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    const expense = await db.getFirstAsync<Expense>('SELECT * FROM expenses WHERE id = ?', [id]);
    if (!expense) throw new Error('Expense not found.');
    if (expense.voided) throw new Error('Expense is already voided.');
    await db.runAsync('UPDATE expenses SET voided = 1, voided_at = ? WHERE id = ?', [now, id]);
    await db.runAsync(
      `INSERT INTO financial_transactions (id, type, account, amount, payment_mode, category, description,
        reference_type, reference_id, transaction_date, created_at)
       VALUES (?, 'income', ?, ?, ?, 'Expense reversal', ?, 'expense_reversal', ?, ?, ?)`,
      [
        uuid(),
        expense.account,
        expense.amount,
        expense.mode,
        `Reversal: ${expense.description} — ${reason}`,
        id,
        now.slice(0, 10),
        now,
      ]
    );
  });
  await logAudit('void', 'expense', id, { reason });
}

export async function getExpenseTotals(from?: string, to?: string): Promise<{
  total: number;
  cash: number;
  bank: number;
  count: number;
}> {
  const db = await getDatabase();
  const conditions = ['voided = 0'];
  const params: string[] = [];
  if (from) {
    conditions.push('date(expense_date) >= date(?)');
    params.push(from);
  }
  if (to) {
    conditions.push('date(expense_date) <= date(?)');
    params.push(to);
  }
  const row = await db.getFirstAsync<{ total: number; cash: number; bank: number; count: number }>(
    `SELECT COALESCE(SUM(amount),0) as total,
      COALESCE(SUM(CASE WHEN account='cash' THEN amount ELSE 0 END),0) as cash,
      COALESCE(SUM(CASE WHEN account='bank' THEN amount ELSE 0 END),0) as bank,
      COUNT(*) as count
     FROM expenses WHERE ${conditions.join(' AND ')}`,
    params
  );
  return row ?? { total: 0, cash: 0, bank: 0, count: 0 };
}
