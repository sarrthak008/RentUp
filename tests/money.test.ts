import { describe, expect, it } from 'vitest';

import {
  clampMoney,
  formatCompactCurrency,
  formatCurrency,
  paiseToInput,
  paiseToRupees,
  rupeesToPaise,
} from '@/utils/money';

describe('rupeesToPaise', () => {
  it('parses whole rupees and decimals exactly', () => {
    expect(rupeesToPaise('100')).toBe(10000);
    expect(rupeesToPaise('1,234.56')).toBe(123456);
    expect(rupeesToPaise('0.05')).toBe(5);
    expect(rupeesToPaise('0.5')).toBe(50);
    expect(rupeesToPaise('0.005')).toBe(0);
  });

  it('handles numbers, negatives and empty input', () => {
    expect(rupeesToPaise(12.34)).toBe(1234);
    expect(rupeesToPaise(-10.5)).toBe(-1050);
    expect(rupeesToPaise('')).toBe(0);
    expect(rupeesToPaise(null)).toBe(0);
    expect(rupeesToPaise('abc')).toBe(0);
    expect(rupeesToPaise('₹ 250.75')).toBe(25075);
  });

  it('does not introduce floating point drift', () => {
    expect(rupeesToPaise('0.1')).toBe(10);
    expect(rupeesToPaise('0.2')).toBe(20);
    expect(rupeesToPaise('0.1') + rupeesToPaise('0.2')).toBe(rupeesToPaise('0.3'));
  });
});

describe('paise formatting helpers', () => {
  it('formats paise as rupee input strings', () => {
    expect(paiseToInput(123456)).toBe('1234.56');
    expect(paiseToInput(5)).toBe('0.05');
    expect(paiseToInput(-1050)).toBe('-10.50');
    expect(paiseToInput(null)).toBe('');
  });

  it('converts to rupees and currency strings', () => {
    expect(paiseToRupees(250)).toBe(2.5);
    expect(formatCurrency(123456)).toContain('1,234.56');
    expect(formatCurrency(123456, { symbol: false })).toBe('1,234.56');
    expect(formatCompactCurrency(150000)).toBe('₹1.5K');
    expect(formatCompactCurrency(15000000)).toBe('₹1.50L');
    expect(formatCompactCurrency(1000000000)).toBe('₹1.00Cr');
  });

  it('clamps non-finite money', () => {
    expect(clampMoney(10.4)).toBe(10);
    expect(clampMoney(10.5)).toBe(11);
    expect(clampMoney(Number.NaN)).toBe(0);
  });
});
