import type { BillingType, InvoiceStatus, PaymentMode, RentalStatus } from '@/types/models';

export const PAYMENT_MODES: { value: PaymentMode; label: string }[] = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'bank', label: 'Bank transfer' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'other', label: 'Other' },
];

export const BILLING_TYPES: { value: BillingType; label: string; short: string }[] = [
  { value: 'hourly', label: 'Hourly', short: 'hour' },
  { value: 'daily', label: 'Daily', short: 'day' },
  { value: 'weekly', label: 'Weekly', short: 'week' },
  { value: 'monthly', label: 'Monthly', short: 'month' },
  { value: 'custom', label: 'Custom (per day)', short: 'day' },
];

export function paymentModeLabel(mode: PaymentMode): string {
  return PAYMENT_MODES.find((item) => item.value === mode)?.label ?? mode;
}

export function billingTypeLabel(type: BillingType): string {
  return BILLING_TYPES.find((item) => item.value === type)?.label ?? type;
}

export function billingTypeShort(type: BillingType): string {
  return BILLING_TYPES.find((item) => item.value === type)?.short ?? 'day';
}

export const RENTAL_STATUS_LABELS: Record<RentalStatus, string> = {
  active: 'Active',
  partially_returned: 'Partially returned',
  returned: 'Returned',
  cancelled: 'Cancelled',
};

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  pending: 'Pending',
  partial: 'Partial',
  paid: 'Paid',
  overdue: 'Overdue',
  cancelled: 'Cancelled',
};

export function cleanPhone(value: string | null | undefined): string {
  return (value ?? '').replace(/[^\d+]/g, '');
}

export function whatsappLink(phone: string | null | undefined, message?: string): string | null {
  const digits = cleanPhone(phone).replace(/^\+/, '');
  if (digits.length < 7) return null;
  const text = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${digits}${text}`;
}

export function callLink(phone: string | null | undefined): string | null {
  const digits = cleanPhone(phone);
  if (digits.length < 7) return null;
  return `tel:${digits}`;
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return `${count} ${count === 1 ? singular : (plural ?? `${singular}s`)}`;
}
