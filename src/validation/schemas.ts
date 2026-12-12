import { z } from 'zod';

const required = (label: string) => z.string().trim().min(1, `${label} is required`);
const optionalText = z.string().trim().optional().or(z.literal(''));

export const firmSchema = z.object({
  name: required('Firm name'),
  owner_name: optionalText,
  mobile: optionalText,
  whatsapp: optionalText,
  address: optionalText,
  city: optionalText,
  state: optionalText,
  pincode: optionalText,
  gst_number: optionalText,
  email: optionalText,
  invoice_prefix: required('Invoice prefix').max(8, 'Use up to 8 characters'),
  financial_year: optionalText,
  logo_uri: z.string().nullable().optional(),
});
export type FirmFormValues = z.infer<typeof firmSchema>;

export const categorySchema = z.object({
  name: required('Category name').max(60, 'Name is too long'),
  description: optionalText,
  color: optionalText,
});

export const itemSchema = z.object({
  name: required('Item name'),
  sku: optionalText,
  category_id: z.string().nullable().optional(),
  description: optionalText,
  unit: required('Unit').max(12),
  tracking_type: z.enum(['quantity', 'machine']),
  total_stock: z.coerce.number().int('Use a whole number').min(0, 'Cannot be negative'),
  rental_rate: z.string().trim().min(1, 'Rate is required'),
  billing_type: z.enum(['hourly', 'daily', 'weekly', 'monthly', 'custom']),
  min_stock_alert: z.coerce.number().int().min(0),
  opening_stock: z.coerce.number().int().min(0).optional(),
  unit_cost: z.string().optional(),
});
export type ItemFormValues = z.infer<typeof itemSchema>;
export type ItemFormInput = z.input<typeof itemSchema>;

export const stockSchema = z.object({
  quantity: z.coerce.number().int('Use a whole number').min(1, 'Quantity must be at least 1'),
  unit_cost: z.string().optional(),
  notes: optionalText,
});

export const adjustStockSchema = z.object({
  quantity: z.coerce.number().int('Use a whole number').refine((v) => v !== 0, 'Adjustment cannot be zero'),
  notes: required('Reason'),
});

export const customerSchema = z.object({
  name: required('Customer name'),
  phone: z.string().trim().optional().or(z.literal('')).refine(
    (value) => !value || value.replace(/\D/g, '').length >= 7,
    'Enter a valid phone number'
  ),
  whatsapp: optionalText,
  address: optionalText,
  company_name: optionalText,
  gst_number: optionalText,
  notes: optionalText,
});
export type CustomerFormValues = z.infer<typeof customerSchema>;

export const siteSchema = z.object({
  name: required('Site name'),
  address: optionalText,
  contact_person: optionalText,
  contact_number: optionalText,
  notes: optionalText,
});

export const rentalItemSchema = z.object({
  item_id: z.string().min(1, 'Select an item'),
  quantity: z.coerce.number().int('Use a whole number').min(1, 'Quantity must be at least 1'),
  rate: z.string().trim().min(1, 'Rate is required'),
  billing_type: z.enum(['hourly', 'daily', 'weekly', 'monthly', 'custom']),
});

export const rentalSchema = z.object({
  customer_id: required('Customer'),
  site_id: z.string().nullable().optional(),
  start_date: required('Start date'),
  expected_return_date: z.string().nullable().optional(),
  billing_type: z.enum(['hourly', 'daily', 'weekly', 'monthly', 'custom']),
  notes: optionalText,
  advance_paid: z.string().optional(),
  advance_mode: z.enum(['cash', 'upi', 'bank', 'cheque', 'other']),
  items: z.array(rentalItemSchema).min(1, 'Add at least one item'),
});
export type RentalFormValues = z.infer<typeof rentalSchema>;

export const returnLineSchema = z.object({
  rental_item_id: z.string(),
  returned: z.coerce.number().int().min(0),
  damaged: z.coerce.number().int().min(0),
  missing: z.coerce.number().int().min(0),
});

export const returnSchema = z.object({
  return_date: required('Return date'),
  notes: optionalText,
  lines: z.array(returnLineSchema).min(1),
});

export const paymentSchema = z.object({
  invoice_id: required('Invoice'),
  amount: z.string().trim().min(1, 'Amount is required'),
  payment_date: required('Payment date'),
  mode: z.enum(['cash', 'upi', 'bank', 'cheque', 'other']),
  reference: optionalText,
  notes: optionalText,
});
export type PaymentFormValues = z.infer<typeof paymentSchema>;

export const expenseSchema = z.object({
  category: required('Category'),
  description: required('Description'),
  amount: z.string().trim().min(1, 'Amount is required'),
  expense_date: required('Date'),
  mode: z.enum(['cash', 'upi', 'bank', 'cheque', 'other']),
  notes: optionalText,
});
export type ExpenseFormValues = z.infer<typeof expenseSchema>;

export const machineSchema = z.object({
  name: required('Machine name'),
  machine_number: required('Machine / asset number'),
  item_id: z.string().nullable().optional(),
  purchase_date: z.string().nullable().optional(),
  status: z.enum(['available', 'rented', 'maintenance', 'retired']),
  hour_meter: z.coerce.number().min(0).default(0),
  hourly_rate: z.string().trim().min(1, 'Hourly rate is required'),
  notes: optionalText,
});

export const maintenanceSchema = z.object({
  type: required('Maintenance type'),
  description: optionalText,
  cost: z.string().optional(),
  service_date: required('Service date'),
  next_service_date: z.string().nullable().optional(),
  notes: optionalText,
});

export const sessionStartSchema = z.object({
  customer_id: z.string().nullable().optional(),
  start_at: required('Start date'),
  start_meter: z.coerce.number().min(0),
  hourly_rate: z.string().trim().min(1, 'Hourly rate is required'),
  notes: optionalText,
});

export const sessionEndSchema = z.object({
  end_at: required('End date'),
  end_meter: z.coerce.number().min(0),
  notes: optionalText,
});

export const pinSchema = z
  .object({
    pin: z.string().regex(/^\d{4,6}$/, 'Use a 4–6 digit PIN'),
    confirm: z.string(),
  })
  .refine((data) => data.pin === data.confirm, {
    message: 'PINs do not match',
    path: ['confirm'],
  });

export const rentalPreferencesSchema = z.object({
  default_billing_type: z.enum(['hourly', 'daily', 'weekly', 'monthly', 'custom']),
  default_rental_days: z.coerce.number().int().min(1).max(365),
  default_due_days: z.coerce.number().int().min(0).max(365),
  tax_rate: z.coerce.number().min(0).max(100),
  default_advance_mode: z.enum(['cash', 'upi', 'bank', 'cheque', 'other']),
  late_fee_note: optionalText,
});

export const invoicePreferencesSchema = z.object({
  invoice_prefix: required('Prefix').max(8),
  financial_year: optionalText,
  invoice_terms: optionalText,
  invoice_footer: optionalText,
  show_gst: z.boolean(),
  signature_name: optionalText,
});

export const paymentPreferencesSchema = z.object({
  default_payment_mode: z.enum(['cash', 'upi', 'bank', 'cheque', 'other']),
  upi_id: optionalText,
  bank_details: optionalText,
  upi_qr_uri: z.string().nullable().optional(),
});
