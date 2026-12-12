import { differenceInCalendarDays, format, isValid, parseISO } from 'date-fns';

export function nowIso(): string {
  return new Date().toISOString();
}

export function todayIso(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return isValid(value) ? value : null;
  const normalized = value.length === 10 ? `${value}T00:00:00` : value;
  try {
    const parsed = normalize(value);
    return parsed;
  } catch {
    const parsed = parseISO(normalized);
    return isValid(parsed) ? parsed : null;
  }
}

function normalize(value: string): Date | null {
  if (value.length === 10) {
    const [year, month, day] = value.split('-').map(Number);
    const local = new Date(year, month - 1, day);
    return isValid(local) ? local : null;
  }
  const parsed = parseISO(value);
  return isValid(parsed) ? parsed : null;
}

export function formatDate(value: string | Date | null | undefined, pattern = 'dd MMM yyyy'): string {
  const date = value instanceof Date ? value : toDate(value);
  if (!date) return '—';
  return format(date, pattern);
}

export function formatDateTime(value: string | Date | null | undefined): string {
  return formatDate(value, 'dd MMM yyyy, h:mm a');
}

export function formatDateShort(value: string | Date | null | undefined): string {
  return formatDate(value, 'dd MMM');
}

export function daysBetween(from: string | Date, to: string | Date): number {
  const a = from instanceof Date ? from : toDate(from);
  const b = to instanceof Date ? to : toDate(to);
  if (!a || !b) return 0;
  return differenceInCalendarDays(b, a);
}

export function addDaysIso(days: number, from: Date = new Date()): string {
  const date = new Date(from);
  date.setDate(date.getDate() + days);
  return format(date, 'yyyy-MM-dd');
}

export function isOverdue(dueDate: string | null | undefined): boolean {
  if (!dueDate) return false;
  const date = toDate(dueDate);
  if (!date) return false;
  return format(date, 'yyyy-MM-dd') < todayIso();
}

export function financialYear(date = new Date()): string {
  const year = date.getFullYear();
  const month = date.getMonth();
  if (month >= 3) return `${year}-${String((year + 1) % 100).padStart(2, '0')}`;
  return `${year - 1}-${String(year % 100).padStart(2, '0')}`;
}

export function timestampForFile(date = new Date()): string {
  return format(date, 'yyyyMMdd-HHmmss');
}

export function humanRelative(value: string | null | undefined): string {
  const date = toDate(value);
  if (!date) return '—';
  const diff = differenceInCalendarDays(new Date(), date);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff === -1) return 'Tomorrow';
  if (diff > 1 && diff < 7) return `${diff} days ago`;
  if (diff < -1 && diff > -7) return `In ${Math.abs(diff)} days`;
  return format(date, 'dd MMM yyyy');
}
