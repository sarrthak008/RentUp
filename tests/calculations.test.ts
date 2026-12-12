import { describe, expect, it } from 'vitest';

import {
  accountForPaymentMode,
  availableStock,
  billingUnits,
  computeBalance,
  invoiceTotals,
  lineTotal,
  nextDocumentNumber,
  percentage,
  rentalStatusFromItems,
  resolveInvoiceStatus,
  roundToRupee,
  stockAfterReturn,
  validateReturnQuantities,
} from '@/services/calculations';

describe('billingUnits', () => {
  it('bills every started day', () => {
    expect(billingUnits('2026-01-01', '2026-01-01', 'daily')).toBe(1);
    expect(billingUnits('2026-01-01', '2026-01-02', 'daily')).toBe(1);
    expect(billingUnits('2026-01-01', '2026-01-03', 'daily')).toBe(2);
    expect(billingUnits('2026-01-01', '2026-01-03T12:00:00', 'daily')).toBe(3);
  });

  it('bills hours, weeks and months', () => {
    expect(billingUnits('2026-01-01T08:00:00', '2026-01-01T09:00:00', 'hourly')).toBe(1);
    expect(billingUnits('2026-01-01T08:00:00', '2026-01-01T11:30:00', 'hourly')).toBe(4);
    expect(billingUnits('2026-01-01', '2026-01-08', 'weekly')).toBe(1);
    expect(billingUnits('2026-01-01', '2026-01-16', 'weekly')).toBe(3);
    expect(billingUnits('2026-01-01', '2026-03-01', 'monthly')).toBe(2);
  });

  it('falls back to a single unit for missing dates', () => {
    expect(billingUnits('2026-01-01', null, 'daily')).toBe(1);
    expect(billingUnits('', null, 'daily')).toBe(1);
  });
});

describe('money calculations', () => {
  it('calculates line totals in paise', () => {
    expect(lineTotal(5000, 3, 2)).toBe(30000);
    expect(lineTotal(0, 3, 2)).toBe(0);
  });

  it('calculates tax and total', () => {
    expect(invoiceTotals(10000, 18)).toEqual({ tax: 1800, total: 11800 });
    expect(invoiceTotals(999, 18)).toEqual({ tax: 180, total: 1179 });
    expect(invoiceTotals(10000, 0)).toEqual({ tax: 0, total: 10000 });
    expect(invoiceTotals(10000, -5)).toEqual({ tax: 0, total: 10000 });
  });

  it('rounds to the nearest rupee', () => {
    expect(roundToRupee(1049)).toBe(1000);
    expect(roundToRupee(1050)).toBe(1100);
  });
});

describe('invoice status', () => {
  it('resolves paid and partial states', () => {
    expect(resolveInvoiceStatus(10000, 10000, '2026-01-01', '2026-02-01')).toBe('paid');
    expect(resolveInvoiceStatus(10000, 5000, '2026-03-01', '2026-02-01')).toBe('partial');
  });

  it('resolves overdue and pending states', () => {
    expect(resolveInvoiceStatus(10000, 0, '2026-01-01', '2026-02-01')).toBe('overdue');
    expect(resolveInvoiceStatus(10000, 0, '2026-03-01', '2026-02-01')).toBe('pending');
    expect(resolveInvoiceStatus(0, 0, null, '2026-02-01')).toBe('pending');
  });
});

describe('stock helpers', () => {
  it('never returns negative available stock', () => {
    expect(availableStock(10, 3, 1, 1)).toBe(5);
    expect(availableStock(2, 3, 0, 0)).toBe(0);
  });

  it('validates return quantities', () => {
    expect(validateReturnQuantities(3, 2, 0, 0)).toEqual({ ok: true });
    expect(validateReturnQuantities(3, 0, 0, 0).ok).toBe(false);
    expect(validateReturnQuantities(3, 4, 0, 0).ok).toBe(false);
    expect(validateReturnQuantities(3, -1, 0, 0).ok).toBe(false);
    expect(validateReturnQuantities(3, 1.5, 0, 0).ok).toBe(false);
  });

  it('moves stock between buckets after a return', () => {
    expect(
      stockAfterReturn(
        { rented_stock: 5, available_stock: 2, damaged_stock: 0, missing_stock: 0 },
        3,
        1,
        0
      )
    ).toEqual({ rented_stock: 1, available_stock: 5, damaged_stock: 1, missing_stock: 0 });
  });

  it('derives rental status from item quantities', () => {
    expect(rentalStatusFromItems([])).toBe('active');
    expect(
      rentalStatusFromItems([
        { quantity: 2, returned_quantity: 0, damaged_quantity: 0, missing_quantity: 0 },
      ])
    ).toBe('active');
    expect(
      rentalStatusFromItems([
        { quantity: 2, returned_quantity: 1, damaged_quantity: 0, missing_quantity: 0 },
      ])
    ).toBe('partially_returned');
    expect(
      rentalStatusFromItems([
        { quantity: 2, returned_quantity: 2, damaged_quantity: 0, missing_quantity: 0 },
      ])
    ).toBe('returned');
  });
});

describe('document numbers and ledger helpers', () => {
  it('increments the highest matching sequence', () => {
    expect(nextDocumentNumber('INV', 2026, [])).toBe('INV-2026-001');
    expect(
      nextDocumentNumber('inv', 2026, ['INV-2026-001', 'INV-2026-007', 'RNT-2026-009'])
    ).toBe('INV-2026-008');
    expect(nextDocumentNumber('RCPT', 2026, ['RCPT-2026-999'])).toBe('RCPT-2026-1000');
  });

  it('maps payment modes to ledger accounts', () => {
    expect(accountForPaymentMode('cash')).toBe('cash');
    expect(accountForPaymentMode('upi')).toBe('bank');
    expect(accountForPaymentMode('cheque')).toBe('bank');
  });

  it('computes percentages, balances and guards division by zero', () => {
    expect(percentage(25, 100)).toBe(25);
    expect(percentage(1, 0)).toBe(0);
    expect(computeBalance(10000, 4000, 1000)).toBe(5000);
  });
});
