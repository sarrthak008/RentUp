import type { BillingType, PaymentMode, InvoiceStatus, RentalStatus, RentalItem } from '@/types/models';
import { todayIso } from '@/utils/dates';

export const BILLING_TYPES: { value: BillingType; label: string; short: string }[] = [
  { value: 'hourly', label: 'Hourly', short: 'hr' },
  { value: 'daily', label: 'Daily', short: 'day' },
  { value: 'weekly', label: 'Weekly', short: 'week' },
  { value: 'monthly', label: 'Monthly', short: 'month' },
  { value: 'custom', label: 'Custom (per day)', short: 'day' },
];

const HOUR_MS = 60 * 60 * 1000;

/**
 * Number of billable units between two date-times. Any started unit is billed
 * as a full unit, with a minimum of 1. Dates are interpreted as local dates.
 */
export function billingUnits(
  start: string | Date,
  end: string | Date | null | undefined,
  billingType: BillingType
): number {
  const startDate = start instanceof Date ? start : parseLocal(start);
  const endDate = end
    ? end instanceof Date
      ? end
      : parseLocal(end)
    : startDate;
  if (!startDate || !endDate) return 1;
  const hours = Math.max(0, (endDate.getTime() - startDate.getTime()) / HOUR_MS);
  const days = hours / 24;
  switch (billingType) {
    case 'hourly':
      return Math.max(1, Math.ceil(hours || 1));
    case 'daily':
    case 'custom':
      return Math.max(1, Math.ceil(days || 1));
    case 'weekly':
      return Math.max(1, Math.ceil(days / 7 || 1));
    case 'monthly':
      return Math.max(1, Math.ceil(days / 30 || 1));
    default:
      return 1;
  }
}

function parseLocal(value: string): Date | null {
  if (!value) return null;
  const date = value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function lineTotal(ratePaise: number, quantity: number, units: number): number {
  return Math.max(0, Math.round(ratePaise * quantity * units));
}

export function invoiceTotals(subtotal: number, taxRate: number): { tax: number; total: number } {
  const safeRate = Number.isFinite(taxRate) ? Math.max(0, taxRate) : 0;
  const tax = Math.round((subtotal * safeRate) / 100);
  return { tax, total: subtotal + tax };
}

export function resolveInvoiceStatus(
  total: number,
  paid: number,
  dueDate: string | null | undefined,
  today = todayIso()
): InvoiceStatus {
  if (paid >= total && total > 0) return 'paid';
  if (paid > 0 && paid < total) return 'partial';
  if (dueDate && dueDate.slice(0, 10) < today && paid < total) return 'overdue';
  return 'pending';
}

export function availableStock(
  total: number,
  rented: number,
  damaged: number,
  missing: number
): number {
  return Math.max(0, total - rented - damaged - missing);
}

export function validateReturnQuantities(
  remaining: number,
  returned: number,
  damaged: number,
  missing: number
): { ok: boolean; error?: string } {
  if ([returned, damaged, missing].some((n) => !Number.isInteger(n) || n < 0)) {
    return { ok: false, error: 'Quantities must be whole, non-negative numbers.' };
  }
  if (returned + damaged + missing === 0) {
    return { ok: false, error: 'Enter at least one item quantity.' };
  }
  if (returned + damaged + missing > remaining) {
    return {
      ok: false,
      error: `Only ${remaining} unit(s) remain with the customer.`,
    };
  }
  return { ok: true };
}

export function stockAfterReturn(
  item: { rented_stock: number; available_stock: number; damaged_stock: number; missing_stock: number },
  returned: number,
  damaged: number,
  missing: number
) {
  return {
    rented_stock: Math.max(0, item.rented_stock - returned - damaged - missing),
    available_stock: item.available_stock + returned,
    damaged_stock: item.damaged_stock + damaged,
    missing_stock: item.missing_stock + missing,
  };
}

export function rentalStatusFromItems(items: Pick<RentalItem, 'quantity' | 'returned_quantity' | 'damaged_quantity' | 'missing_quantity'>[]): RentalStatus {
  if (items.length === 0) return 'active';
  const remaining = items.map(
    (i) => i.quantity - i.returned_quantity - i.damaged_quantity - i.missing_quantity
  );
  const totalRemaining = remaining.reduce((sum, n) => sum + n, 0);
  if (totalRemaining <= 0) return 'returned';
  const totalOriginal = items.reduce((sum, i) => sum + i.quantity, 0);
  if (totalRemaining < totalOriginal) return 'partially_returned';
  return 'active';
}

export function accountForPaymentMode(mode: PaymentMode): 'cash' | 'bank' {
  return mode === 'cash' ? 'cash' : 'bank';
}

export function nextDocumentNumber(
  prefix: string,
  year: number | string,
  existingNumbers: string[],
  padding = 3
): string {
  const cleanPrefix = (prefix || 'INV').trim().toUpperCase();
  const base = `${cleanPrefix}-${year}-`;
  let max = 0;
  for (const number of existingNumbers) {
    if (!number.startsWith(base)) continue;
    const sequence = Number.parseInt(number.slice(base.length), 10);
    if (Number.isFinite(sequence) && sequence > max) max = sequence;
  }
  return `${base}${String(max + 1).padStart(padding, '0')}`;
}

export function percentage(part: number, whole: number): number {
  if (!whole) return 0;
  return Math.round((part / whole) * 100);
}

export function computeBalance(income: number, expenses: number, refunds: number): number {
  return income - expenses - refunds;
}

export function roundToRupee(paise: number): number {
  return Math.round(paise / 100) * 100;
}
