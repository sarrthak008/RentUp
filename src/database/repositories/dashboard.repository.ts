import { getDatabase } from '@/database';
import type { DashboardData } from '@/types/domain';
import type { AuditLog, Invoice, Item, Rental } from '@/types/models';
import { todayIso } from '@/utils/dates';
import { refreshOverdueInvoices } from './invoice.repository';

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export async function getDashboardData(): Promise<DashboardData> {
  const db = await getDatabase();
  await refreshOverdueInvoices();

  const balanceRows = await db.getAllAsync<{ account: string; total: number }>(
    `SELECT account, COALESCE(SUM(CASE WHEN type = 'income' THEN amount WHEN type IN ('expense','refund') THEN -amount ELSE 0 END),0) as total
     FROM financial_transactions GROUP BY account`
  );
  const cash = balanceRows.find((row) => row.account === 'cash')?.total ?? 0;
  const bank = balanceRows.find((row) => row.account === 'bank')?.total ?? 0;

  const invoiceTotals = await db.getFirstAsync<{ revenue: number; outstanding: number; invoices: number }>(
    `SELECT COALESCE(SUM(total),0) as revenue,
      COALESCE(SUM(balance),0) as outstanding,
      COUNT(*) as invoices
     FROM invoices WHERE status != 'cancelled'`
  );
  const receivedRow = await db.getFirstAsync<{ received: number }>(
    'SELECT COALESCE(SUM(amount),0) as received FROM payments'
  );
  const rentalCounts = await db.getFirstAsync<{ active: number; partial: number }>(
    `SELECT
      COALESCE(SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END),0) as active,
      COALESCE(SUM(CASE WHEN status = 'partially_returned' THEN 1 ELSE 0 END),0) as partial
     FROM rentals`
  );
  const inventory = await db.getFirstAsync<{
    items: number;
    available: number;
    rented: number;
    damaged: number;
    missing: number;
  }>(
    `SELECT COUNT(*) as items, COALESCE(SUM(available_stock),0) as available,
      COALESCE(SUM(rented_stock),0) as rented, COALESCE(SUM(damaged_stock),0) as damaged,
      COALESCE(SUM(missing_stock),0) as missing
     FROM items WHERE archived = 0`
  );
  const counts = await db.getFirstAsync<{ customers: number; expenses: number }>(
    `SELECT (SELECT COUNT(*) FROM customers WHERE archived = 0) as customers,
      (SELECT COUNT(*) FROM expenses WHERE voided = 0) as expenses`
  );

  const overdueInvoices = await db.getAllAsync<Invoice>(
    `SELECT i.*, c.name as customer_name FROM invoices i
     JOIN customers c ON c.id = i.customer_id
     WHERE i.balance > 0 AND i.status != 'cancelled' AND i.due_date IS NOT NULL AND date(i.due_date) < date(?)
     ORDER BY i.due_date ASC LIMIT 5`,
    [todayIso()]
  );

  const upcomingReturns = await db.getAllAsync<Rental>(
    `SELECT r.*, c.name as customer_name, s.name as site_name FROM rentals r
     JOIN customers c ON c.id = r.customer_id LEFT JOIN sites s ON s.id = r.site_id
     WHERE r.status IN ('active','partially_returned') AND r.expected_return_date IS NOT NULL
       AND date(r.expected_return_date) >= date(?)
     ORDER BY r.expected_return_date ASC LIMIT 5`,
    [todayIso()]
  );

  const lowStock = await db.getAllAsync<Item>(
    `SELECT i.*, c.name as category_name FROM items i LEFT JOIN categories c ON c.id = i.category_id
     WHERE i.archived = 0 AND i.min_stock_alert > 0 AND i.available_stock <= i.min_stock_alert
     ORDER BY (i.available_stock - i.min_stock_alert) ASC LIMIT 5`
  );

  const recentActivity = await db.getAllAsync<AuditLog>(
    'SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 8'
  );

  const months: string[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(monthKey(date));
  }
  const startMonth = `${months[0]}-01`;
  const revenueByMonth = await db.getAllAsync<{ month: string; total: number }>(
    `SELECT substr(issue_date,1,7) as month, COALESCE(SUM(total),0) as total
     FROM invoices WHERE status != 'cancelled' AND date(issue_date) >= date(?) GROUP BY month`,
    [startMonth]
  );
  const expensesByMonth = await db.getAllAsync<{ month: string; total: number }>(
    `SELECT substr(expense_date,1,7) as month, COALESCE(SUM(amount),0) as total
     FROM expenses WHERE voided = 0 AND date(expense_date) >= date(?) GROUP BY month`,
    [startMonth]
  );
  const monthly = months.map((month) => ({
    month,
    revenue: revenueByMonth.find((row) => row.month === month)?.total ?? 0,
    expenses: expensesByMonth.find((row) => row.month === month)?.total ?? 0,
  }));

  return {
    balances: { cash, bank, total: cash + bank },
    revenue: invoiceTotals?.revenue ?? 0,
    outstanding: invoiceTotals?.outstanding ?? 0,
    received: receivedRow?.received ?? 0,
    activeRentals: rentalCounts?.active ?? 0,
    partialRentals: rentalCounts?.partial ?? 0,
    totalItems: inventory?.items ?? 0,
    availableStock: inventory?.available ?? 0,
    rentedStock: inventory?.rented ?? 0,
    damagedStock: inventory?.damaged ?? 0,
    missingStock: inventory?.missing ?? 0,
    overdueInvoices,
    upcomingReturns,
    lowStock,
    recentActivity,
    monthly,
    counts: {
      customers: counts?.customers ?? 0,
      invoices: invoiceTotals?.invoices ?? 0,
      expenses: counts?.expenses ?? 0,
    },
  };
}
