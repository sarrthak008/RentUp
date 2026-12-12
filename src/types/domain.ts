import type { AuditLog, Invoice, Item, Rental } from '@/types/models';

export type DashboardData = {
  balances: { cash: number; bank: number; total: number };
  revenue: number;
  received: number;
  outstanding: number;
  activeRentals: number;
  partialRentals: number;
  totalItems: number;
  availableStock: number;
  rentedStock: number;
  damagedStock: number;
  missingStock: number;
  overdueInvoices: Invoice[];
  upcomingReturns: Rental[];
  lowStock: Item[];
  recentActivity: AuditLog[];
  monthly: { month: string; revenue: number; expenses: number }[];
  counts: { customers: number; invoices: number; expenses: number };
};

export type BackupTableName =
  | 'firms'
  | 'categories'
  | 'items'
  | 'stock_transactions'
  | 'customers'
  | 'sites'
  | 'rentals'
  | 'rental_items'
  | 'equipment_movements'
  | 'returns'
  | 'return_items'
  | 'invoices'
  | 'invoice_items'
  | 'payments'
  | 'financial_transactions'
  | 'machines'
  | 'machine_sessions'
  | 'maintenance'
  | 'expenses'
  | 'settings'
  | 'audit_logs';

export type BackupFile = {
  appName: string;
  appId: string;
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  currency: 'INR';
  firm: Record<string, unknown> | null;
  note?: string;
  data: Record<BackupTableName, Record<string, unknown>[]>;
};

export type BackupValidation = {
  valid: boolean;
  errors: string[];
  warnings: string[];
  counts: Partial<Record<BackupTableName, number>>;
  totalRecords: number;
  metadata: {
    appName?: string;
    schemaVersion?: number;
    exportedAt?: string;
    firmName?: string;
  };
  backup?: BackupFile;
};

export type ImportMode = 'replace' | 'merge';

export type ImportSummary = {
  mode: ImportMode;
  inserted: number;
  skipped: number;
  warnings: string[];
  safetyBackupUri?: string;
  tables: Record<string, number>;
};

export type ReportType =
  | 'income'
  | 'expenses'
  | 'outstanding'
  | 'customer_outstanding'
  | 'active_rentals'
  | 'returns'
  | 'stock_movements'
  | 'damages'
  | 'item_history'
  | 'profit';

export type ReportColumn = {
  key: string;
  label: string;
  money?: boolean;
  date?: boolean;
  align?: 'left' | 'right';
  width?: number;
};

export type ReportRow = Record<string, string | number | null>;

export type ReportResult = {
  type: ReportType;
  title: string;
  description: string;
  from: string;
  to: string;
  columns: ReportColumn[];
  rows: ReportRow[];
  totals: Record<string, number>;
};
