import { describe, expect, it } from 'vitest';

import {
  adjustStockSchema,
  customerSchema,
  firmSchema,
  itemSchema,
  pinSchema,
  rentalSchema,
  siteSchema,
} from '@/validation/schemas';

const firmBase = {
  name: 'Sharma Equipment',
  invoice_prefix: 'INV',
};

const itemBase = {
  name: 'Concrete mixer',
  unit: 'piece',
  tracking_type: 'quantity' as const,
  total_stock: 4,
  rental_rate: '500',
  billing_type: 'daily' as const,
  min_stock_alert: 1,
};

describe('firmSchema', () => {
  it('accepts a minimal firm and trims text', () => {
    const result = firmSchema.parse({ ...firmBase, name: '  Sharma Equipment  ' });
    expect(result.name).toBe('Sharma Equipment');
    expect(result.invoice_prefix).toBe('INV');
  });

  it('requires a name and invoice prefix', () => {
    expect(firmSchema.safeParse({ name: '', invoice_prefix: 'INV' }).success).toBe(false);
    expect(firmSchema.safeParse({ name: 'Firm', invoice_prefix: '' }).success).toBe(false);
  });

  it('limits the invoice prefix to 8 characters', () => {
    expect(firmSchema.safeParse({ ...firmBase, invoice_prefix: 'ABCDEFGHI' }).success).toBe(false);
  });
});

describe('itemSchema', () => {
  it('coerces string numbers for stock fields', () => {
    const result = itemSchema.parse({
      ...itemBase,
      total_stock: '12',
      min_stock_alert: '3',
    });
    expect(result.total_stock).toBe(12);
    expect(result.min_stock_alert).toBe(3);
  });

  it('rejects negative or fractional stock', () => {
    expect(itemSchema.safeParse({ ...itemBase, total_stock: -1 }).success).toBe(false);
    expect(itemSchema.safeParse({ ...itemBase, total_stock: 1.5 }).success).toBe(false);
  });

  it('requires a rental rate', () => {
    expect(itemSchema.safeParse({ ...itemBase, rental_rate: '' }).success).toBe(false);
  });
});

describe('customerSchema', () => {
  it('accepts empty phone and valid phone', () => {
    expect(customerSchema.safeParse({ name: 'A', phone: '' }).success).toBe(true);
    expect(customerSchema.safeParse({ name: 'A', phone: '98765 43210' }).success).toBe(true);
  });

  it('rejects a short phone number', () => {
    expect(customerSchema.safeParse({ name: 'A', phone: '123' }).success).toBe(false);
  });

  it('requires a customer name', () => {
    expect(customerSchema.safeParse({ name: '   ' }).success).toBe(false);
  });
});

describe('siteSchema', () => {
  it('requires only a site name', () => {
    expect(siteSchema.parse({ name: 'Site A' }).name).toBe('Site A');
    expect(siteSchema.safeParse({ name: '' }).success).toBe(false);
  });
});

describe('rentalSchema', () => {
  const rental = {
    customer_id: 'customer-1',
    start_date: '2026-01-01',
    billing_type: 'daily' as const,
    advance_mode: 'cash' as const,
    items: [
      {
        item_id: 'item-1',
        quantity: '2',
        rate: '500',
        billing_type: 'daily' as const,
      },
    ],
  };

  it('accepts a valid rental and coerces quantity', () => {
    const parsed = rentalSchema.parse(rental);
    expect(parsed.items[0].quantity).toBe(2);
  });

  it('requires at least one item and a customer', () => {
    expect(rentalSchema.safeParse({ ...rental, items: [] }).success).toBe(false);
    expect(rentalSchema.safeParse({ ...rental, customer_id: '' }).success).toBe(false);
  });

  it('rejects a zero quantity line', () => {
    expect(
      rentalSchema.safeParse({
        ...rental,
        items: [{ ...rental.items[0], quantity: '0' }],
      }).success
    ).toBe(false);
  });
});

describe('pinSchema', () => {
  it('accepts matching 4 to 6 digit pins', () => {
    expect(pinSchema.safeParse({ pin: '1234', confirm: '1234' }).success).toBe(true);
    expect(pinSchema.safeParse({ pin: '123456', confirm: '123456' }).success).toBe(true);
  });

  it('rejects mismatches and invalid lengths', () => {
    expect(pinSchema.safeParse({ pin: '1234', confirm: '4321' }).success).toBe(false);
    expect(pinSchema.safeParse({ pin: '123', confirm: '123' }).success).toBe(false);
    expect(pinSchema.safeParse({ pin: '1234567', confirm: '1234567' }).success).toBe(false);
    expect(pinSchema.safeParse({ pin: 'abcd', confirm: 'abcd' }).success).toBe(false);
  });
});

describe('adjustStockSchema', () => {
  it('requires a non-zero adjustment and a reason', () => {
    expect(adjustStockSchema.safeParse({ quantity: '2', notes: 'New purchase' }).success).toBe(true);
    expect(adjustStockSchema.safeParse({ quantity: '0', notes: 'New purchase' }).success).toBe(false);
    expect(adjustStockSchema.safeParse({ quantity: '2', notes: '' }).success).toBe(false);
  });
});
