/**
 * All monetary values are stored as integer paise (1 rupee = 100 paise).
 * These helpers parse and format without floating point rounding errors.
 */

export function rupeesToPaise(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.round(value * 100) : 0;
  }
  const cleaned = value.replace(/[₹,\s]/g, '');
  if (!/^-?\d*(\.\d{0,2})?$/.test(cleaned) || cleaned === '' || cleaned === '-') return 0;
  const negative = cleaned.startsWith('-');
  const unsigned = negative ? cleaned.slice(1) : cleaned;
  const [whole = '0', fraction = ''] = unsigned.split('.');
  const paise = Number.parseInt(whole || '0', 10) * 100 + Number.parseInt(fraction.padEnd(2, '0') || '0', 10);
  if (!Number.isFinite(paise)) return 0;
  return negative ? -paise : paise;
}

export function paiseToInput(paise: number | null | undefined): string {
  if (paise === null || paise === undefined) return '';
  const sign = paise < 0 ? '-' : '';
  const absolute = Math.abs(paise);
  return `${sign}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, '0')}`;
}

export function paiseToRupees(paise: number): number {
  return paise / 100;
}

export function formatCurrency(paise: number | null | undefined, options?: { symbol?: boolean; decimals?: boolean }): string {
  const value = paise ?? 0;
  const symbol = options?.symbol ?? true;
  const decimals = options?.decimals ?? true;
  const absolute = Math.abs(value) / 100;
  const formatted = absolute.toLocaleString('en-IN', {
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  });
  return `${value < 0 ? '-' : ''}${symbol ? '₹' : ''}${formatted}`;
}

export function formatCompactCurrency(paise: number | null | undefined): string {
  const value = (paise ?? 0) / 100;
  const absolute = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (absolute >= 10000000) return `${sign}₹${(absolute / 10000000).toFixed(2)}Cr`;
  if (absolute >= 100000) return `${sign}₹${(absolute / 100000).toFixed(2)}L`;
  if (absolute >= 1000) return `${sign}₹${(absolute / 1000).toFixed(1)}K`;
  return `${sign}₹${absolute.toFixed(0)}`;
}

export function formatNumber(value: number | null | undefined): string {
  return (value ?? 0).toLocaleString('en-IN');
}

export function clampMoney(paise: number): number {
  return Number.isFinite(paise) ? Math.round(paise) : 0;
}
