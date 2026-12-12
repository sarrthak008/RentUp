import { getDatabase } from '@/database';
import type { ReportResult, ReportRow, ReportType } from '@/types/domain';

export const REPORT_OPTIONS: { type: ReportType; title: string; description: string; icon: string }[] = [
  { type: 'income', title: 'Income (receipts)', description: 'Every payment actually received', icon: 'Wallet' },
  { type: 'expenses', title: 'Expenses', description: 'Business costs and spending', icon: 'Receipt' },
  { type: 'profit', title: 'Profit overview', description: 'Invoiced revenue minus expenses', icon: 'ChartNoAxesCombined' },
  { type: 'outstanding', title: 'Outstanding invoices', description: 'Unpaid balances by invoice', icon: 'FileText' },
  { type: 'customer_outstanding', title: 'Customer balances', description: 'Outstanding amount by customer', icon: 'Users' },
  { type: 'active_rentals', title: 'Active rentals', description: 'Equipment currently with customers', icon: 'Package' },
  { type: 'returns', title: 'Return history', description: 'Partial and full return batches', icon: 'RotateCcw' },
  { type: 'stock_movements', title: 'Stock movement', description: 'Every inventory transaction', icon: 'Warehouse' },
  { type: 'damages', title: 'Damaged & missing', description: 'Write-offs recorded on returns', icon: 'ShieldAlert' },
  { type: 'item_history', title: 'Item rental history', description: 'Rental performance by item', icon: 'ClipboardList' },
];

export async function getReport(type: ReportType, from: string, to: string): Promise<ReportResult> {
  const db = await getDatabase();
  const base = { type, from, to, totals: {} as Record<string, number> };
  let rows: ReportRow[] = [];
  let title = '';
  let description = '';
  let columns: ReportResult['columns'] = [];

  switch (type) {
    case 'income': {
      title = 'Income (receipts)';
      description = `${from} to ${to} · actual money received`;
      columns = [
        { key: 'date', label: 'Date', date: true },
        { key: 'receipt', label: 'Receipt' },
        { key: 'customer', label: 'Customer' },
        { key: 'invoice', label: 'Invoice' },
        { key: 'mode', label: 'Mode' },
        { key: 'amount', label: 'Amount', money: true, align: 'right' },
      ];
      rows = await db.getAllAsync<ReportRow>(
        `SELECT p.payment_date as date, p.receipt_number as receipt, c.name as customer,
          COALESCE(i.invoice_number, '—') as invoice, p.mode, p.amount
         FROM payments p JOIN customers c ON c.id = p.customer_id
         LEFT JOIN invoices i ON i.id = p.invoice_id
         WHERE date(p.payment_date) BETWEEN date(?) AND date(?) ORDER BY p.payment_date DESC, p.created_at DESC`,
        [from, to]
      );
      break;
    }
    case 'expenses': {
      title = 'Expense report';
      description = `${from} to ${to} · recorded business expenses`;
      columns = [
        { key: 'date', label: 'Date', date: true },
        { key: 'category', label: 'Category' },
        { key: 'description', label: 'Description' },
        { key: 'mode', label: 'Mode' },
        { key: 'account', label: 'Account' },
        { key: 'amount', label: 'Amount', money: true, align: 'right' },
      ];
      rows = await db.getAllAsync<ReportRow>(
        `SELECT expense_date as date, category, description, mode, account, amount FROM expenses
         WHERE voided = 0 AND date(expense_date) BETWEEN date(?) AND date(?)
         ORDER BY expense_date DESC`,
        [from, to]
      );
      break;
    }
    case 'profit': {
      title = 'Profit overview';
      description = `${from} to ${to} · invoiced revenue vs expenses (accrual)`;
      columns = [
        { key: 'month', label: 'Month' },
        { key: 'invoiced', label: 'Invoiced', money: true, align: 'right' },
        { key: 'expenses', label: 'Expenses', money: true, align: 'right' },
        { key: 'profit', label: 'Profit', money: true, align: 'right' },
      ];
      const revenue = await db.getAllAsync<{ month: string; total: number }>(
        `SELECT substr(issue_date,1,7) as month, COALESCE(SUM(total),0) as total FROM invoices
         WHERE status != 'cancelled' AND date(issue_date) BETWEEN date(?) AND date(?) GROUP BY month ORDER BY month`,
        [from, to]
      );
      const expenses = await db.getAllAsync<{ month: string; total: number }>(
        `SELECT substr(expense_date,1,7) as month, COALESCE(SUM(amount),0) as total FROM expenses
         WHERE voided = 0 AND date(expense_date) BETWEEN date(?) AND date(?) GROUP BY month ORDER BY month`,
        [from, to]
      );
      const months = Array.from(new Set([...revenue.map((r) => r.month), ...expenses.map((e) => e.month)])).sort();
      rows = months.map((month) => {
        const invoiced = revenue.find((r) => r.month === month)?.total ?? 0;
        const spent = expenses.find((e) => e.month === month)?.total ?? 0;
        return { month, invoiced, expenses: spent, profit: invoiced - spent };
      });
      break;
    }
    case 'outstanding': {
      title = 'Outstanding invoices';
      description = 'All unpaid balances, regardless of date range';
      columns = [
        { key: 'invoice', label: 'Invoice' },
        { key: 'customer', label: 'Customer' },
        { key: 'issue_date', label: 'Issued', date: true },
        { key: 'due_date', label: 'Due', date: true },
        { key: 'status', label: 'Status' },
        { key: 'total', label: 'Total', money: true, align: 'right' },
        { key: 'paid', label: 'Paid', money: true, align: 'right' },
        { key: 'balance', label: 'Balance', money: true, align: 'right' },
      ];
      rows = await db.getAllAsync<ReportRow>(
        `SELECT i.invoice_number as invoice, c.name as customer, i.issue_date, i.due_date,
          i.status, i.total, i.amount_paid as paid, i.balance
         FROM invoices i JOIN customers c ON c.id = i.customer_id
         WHERE i.balance > 0 AND i.status != 'cancelled'
         ORDER BY i.due_date ASC, i.issue_date ASC`
      );
      break;
    }
    case 'customer_outstanding': {
      title = 'Customer outstanding balances';
      description = 'Outstanding amount grouped by customer';
      columns = [
        { key: 'customer', label: 'Customer' },
        { key: 'phone', label: 'Phone' },
        { key: 'invoices', label: 'Invoices', align: 'right' },
        { key: 'balance', label: 'Outstanding', money: true, align: 'right' },
      ];
      rows = await db.getAllAsync<ReportRow>(
        `SELECT c.name as customer, COALESCE(c.phone,'—') as phone, COUNT(i.id) as invoices,
          COALESCE(SUM(i.balance),0) as balance
         FROM invoices i JOIN customers c ON c.id = i.customer_id
         WHERE i.balance > 0 AND i.status != 'cancelled'
         GROUP BY c.id ORDER BY balance DESC`
      );
      break;
    }
    case 'active_rentals': {
      title = 'Active rentals';
      description = 'Equipment currently issued to customers';
      columns = [
        { key: 'rental', label: 'Rental' },
        { key: 'customer', label: 'Customer' },
        { key: 'start_date', label: 'Start', date: true },
        { key: 'expected_return_date', label: 'Due back', date: true },
        { key: 'remaining', label: 'Qty out', align: 'right' },
        { key: 'invoice_total', label: 'Invoice', money: true, align: 'right' },
        { key: 'balance', label: 'Balance', money: true, align: 'right' },
      ];
      rows = await db.getAllAsync<ReportRow>(
        `SELECT r.rental_number as rental, c.name as customer, r.start_date, r.expected_return_date,
          (SELECT COALESCE(SUM(ri.quantity - ri.returned_quantity - ri.damaged_quantity - ri.missing_quantity),0)
            FROM rental_items ri WHERE ri.rental_id = r.id) as remaining,
          COALESCE(i.total,0) as invoice_total, COALESCE(i.balance,0) as balance
         FROM rentals r JOIN customers c ON c.id = r.customer_id
         LEFT JOIN invoices i ON i.rental_id = r.id
         WHERE r.status IN ('active','partially_returned')
         ORDER BY r.start_date DESC`
      );
      break;
    }
    case 'returns': {
      title = 'Return history';
      description = `${from} to ${to} · partial and full returns`;
      columns = [
        { key: 'date', label: 'Date', date: true },
        { key: 'rental', label: 'Rental' },
        { key: 'customer', label: 'Customer' },
        { key: 'returned', label: 'Returned', align: 'right' },
        { key: 'damaged', label: 'Damaged', align: 'right' },
        { key: 'missing', label: 'Missing', align: 'right' },
        { key: 'notes', label: 'Notes' },
      ];
      rows = await db.getAllAsync<ReportRow>(
        `SELECT ret.return_date as date, r.rental_number as rental, c.name as customer,
          COALESCE(SUM(ri.returned_quantity),0) as returned,
          COALESCE(SUM(ri.damaged_quantity),0) as damaged,
          COALESCE(SUM(ri.missing_quantity),0) as missing,
          COALESCE(ret.notes, '—') as notes
         FROM returns ret JOIN rentals r ON r.id = ret.rental_id
         JOIN customers c ON c.id = ret.customer_id
         LEFT JOIN return_items ri ON ri.return_id = ret.id
         WHERE date(ret.return_date) BETWEEN date(?) AND date(?)
         GROUP BY ret.id ORDER BY ret.return_date DESC`,
        [from, to]
      );
      break;
    }
    case 'stock_movements': {
      title = 'Stock movement history';
      description = `${from} to ${to} · all inventory ledger entries`;
      columns = [
        { key: 'date', label: 'Date', date: true },
        { key: 'item', label: 'Item' },
        { key: 'type', label: 'Type' },
        { key: 'quantity', label: 'Qty', align: 'right' },
        { key: 'reference', label: 'Reference' },
        { key: 'notes', label: 'Notes' },
      ];
      rows = await db.getAllAsync<ReportRow>(
        `SELECT st.created_at as date, i.name as item, st.type, st.quantity,
          COALESCE(st.reference_type,'—') as reference, COALESCE(st.notes,'—') as notes
         FROM stock_transactions st JOIN items i ON i.id = st.item_id
         WHERE date(st.created_at) BETWEEN date(?) AND date(?) ORDER BY st.created_at DESC`,
        [from, to]
      );
      break;
    }
    case 'damages': {
      title = 'Damaged & missing items';
      description = `${from} to ${to} · recorded write-offs`;
      columns = [
        { key: 'date', label: 'Date', date: true },
        { key: 'item', label: 'Item' },
        { key: 'type', label: 'Type' },
        { key: 'quantity', label: 'Qty', align: 'right' },
        { key: 'reference', label: 'Reference' },
        { key: 'notes', label: 'Notes' },
      ];
      rows = await db.getAllAsync<ReportRow>(
        `SELECT st.created_at as date, i.name as item, st.type, st.quantity,
          COALESCE(st.reference_type,'—') as reference, COALESCE(st.notes,'—') as notes
         FROM stock_transactions st JOIN items i ON i.id = st.item_id
         WHERE st.type IN ('damage','missing') AND date(st.created_at) BETWEEN date(?) AND date(?)
         ORDER BY st.created_at DESC`,
        [from, to]
      );
      break;
    }
    case 'item_history': {
      title = 'Item rental history';
      description = `${from} to ${to} · rental activity by item`;
      columns = [
        { key: 'date', label: 'Start', date: true },
        { key: 'rental', label: 'Rental' },
        { key: 'customer', label: 'Customer' },
        { key: 'item', label: 'Item' },
        { key: 'quantity', label: 'Qty', align: 'right' },
        { key: 'returned', label: 'Returned', align: 'right' },
        { key: 'damaged', label: 'Damaged', align: 'right' },
        { key: 'missing', label: 'Missing', align: 'right' },
        { key: 'revenue', label: 'Value', money: true, align: 'right' },
      ];
      rows = await db.getAllAsync<ReportRow>(
        `SELECT r.start_date as date, r.rental_number as rental, c.name as customer, ri.item_name as item,
          ri.quantity, ri.returned_quantity as returned, ri.damaged_quantity as damaged,
          ri.missing_quantity as missing, ri.line_total as revenue
         FROM rental_items ri JOIN rentals r ON r.id = ri.rental_id
         JOIN customers c ON c.id = r.customer_id
         WHERE r.status != 'cancelled' AND date(r.start_date) BETWEEN date(?) AND date(?)
         ORDER BY r.start_date DESC`,
        [from, to]
      );
      break;
    }
    default:
      throw new Error('Unknown report type.');
  }

  const totals: Record<string, number> = {};
  for (const column of columns) {
    if (!column.money) continue;
    totals[column.key] = rows.reduce((sum, row) => sum + Number(row[column.key] ?? 0), 0);
  }
  return { ...base, title, description, columns, rows, totals };
}
