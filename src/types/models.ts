export type BillingType = 'hourly' | 'daily' | 'weekly' | 'monthly' | 'custom';
export type TrackingType = 'quantity' | 'machine';
export type RentalStatus = 'active' | 'partially_returned' | 'returned' | 'cancelled';
export type InvoiceStatus = 'pending' | 'partial' | 'paid' | 'overdue' | 'cancelled';
export type PaymentMode = 'cash' | 'upi' | 'bank' | 'cheque' | 'other';
export type LedgerAccount = 'cash' | 'bank';
export type StockTransactionType =
  | 'opening_stock'
  | 'purchase'
  | 'rental_issue'
  | 'rental_return'
  | 'damage'
  | 'missing'
  | 'adjustment';
export type FinancialTransactionType = 'income' | 'expense' | 'refund';
export type MachineStatus = 'available' | 'rented' | 'maintenance' | 'retired';
export type MachineSessionStatus = 'active' | 'completed' | 'cancelled';

export type Firm = {
  id: string;
  name: string;
  owner_name: string | null;
  mobile: string | null;
  whatsapp: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  logo_uri: string | null;
  gst_number: string | null;
  email: string | null;
  invoice_prefix: string;
  financial_year: string | null;
  created_at: string;
  updated_at: string;
};

export type Category = {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
  archived: number;
  created_at: string;
  updated_at: string;
  item_count?: number;
};

export type Item = {
  id: string;
  name: string;
  sku: string | null;
  category_id: string | null;
  description: string | null;
  unit: string;
  tracking_type: TrackingType;
  total_stock: number;
  available_stock: number;
  rented_stock: number;
  damaged_stock: number;
  missing_stock: number;
  rental_rate: number;
  billing_type: BillingType;
  min_stock_alert: number;
  archived: number;
  created_at: string;
  updated_at: string;
  category_name?: string | null;
};

export type StockTransaction = {
  id: string;
  item_id: string;
  type: StockTransactionType;
  quantity: number;
  unit_cost: number | null;
  reference_type: string | null;
  reference_id: string | null;
  notes: string | null;
  created_at: string;
};

export type Customer = {
  id: string;
  name: string;
  phone: string | null;
  whatsapp: string | null;
  address: string | null;
  company_name: string | null;
  gst_number: string | null;
  notes: string | null;
  archived: number;
  created_at: string;
  updated_at: string;
  site_count?: number;
  active_rentals?: number;
  outstanding?: number;
};

export type Site = {
  id: string;
  customer_id: string;
  name: string;
  address: string | null;
  contact_person: string | null;
  contact_number: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type Rental = {
  id: string;
  rental_number: string;
  customer_id: string;
  site_id: string | null;
  status: RentalStatus;
  start_date: string;
  expected_return_date: string | null;
  billing_type: BillingType;
  notes: string | null;
  advance_paid: number;
  created_at: string;
  updated_at: string;
  customer_name?: string;
  customer_phone?: string | null;
  site_name?: string | null;
  invoice_number?: string | null;
  invoice_status?: InvoiceStatus | null;
  invoice_total?: number | null;
  invoice_balance?: number | null;
  remaining_quantity?: number;
};

export type RentalItem = {
  id: string;
  rental_id: string;
  item_id: string;
  item_name: string;
  unit: string;
  quantity: number;
  returned_quantity: number;
  damaged_quantity: number;
  missing_quantity: number;
  rate: number;
  billing_type: BillingType;
  units: number;
  line_total: number;
  created_at: string;
};

export type EquipmentMovement = {
  id: string;
  rental_id: string;
  rental_item_id: string | null;
  item_id: string;
  type: 'issue' | 'return' | 'damage' | 'missing' | 'adjustment';
  quantity: number;
  notes: string | null;
  created_at: string;
};

export type ReturnBatch = {
  id: string;
  rental_id: string;
  customer_id: string;
  return_date: string;
  notes: string | null;
  created_at: string;
  rental_number?: string;
  customer_name?: string;
};

export type ReturnLine = {
  id: string;
  return_id: string;
  rental_item_id: string;
  item_id: string;
  returned_quantity: number;
  damaged_quantity: number;
  missing_quantity: number;
  item_name?: string;
};

export type Invoice = {
  id: string;
  invoice_number: string;
  rental_id: string | null;
  customer_id: string;
  issue_date: string;
  due_date: string | null;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total: number;
  amount_paid: number;
  balance: number;
  status: InvoiceStatus;
  terms: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  customer_name?: string;
  customer_phone?: string | null;
  invoice_type?: string;
};

export type InvoiceItem = {
  id: string;
  invoice_id: string;
  item_id: string | null;
  description: string;
  quantity: number;
  rate: number;
  units: number;
  amount: number;
  created_at: string;
};

export type Payment = {
  id: string;
  receipt_number: string;
  customer_id: string;
  rental_id: string | null;
  invoice_id: string | null;
  amount: number;
  payment_date: string;
  mode: PaymentMode;
  reference: string | null;
  notes: string | null;
  created_at: string;
  customer_name?: string;
  invoice_number?: string | null;
  rental_number?: string | null;
};

export type FinancialTransaction = {
  id: string;
  type: FinancialTransactionType;
  account: LedgerAccount;
  amount: number;
  payment_mode: PaymentMode;
  category: string;
  description: string | null;
  reference_type: string | null;
  reference_id: string | null;
  transaction_date: string;
  created_at: string;
};

export type Machine = {
  id: string;
  item_id: string | null;
  name: string;
  machine_number: string;
  purchase_date: string | null;
  status: MachineStatus;
  hour_meter: number;
  hourly_rate: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
  item_name?: string | null;
};

export type MachineSession = {
  id: string;
  machine_id: string;
  customer_id: string | null;
  rental_id: string | null;
  invoice_id: string | null;
  start_at: string;
  end_at: string | null;
  start_meter: number;
  end_meter: number | null;
  total_hours: number | null;
  hourly_rate: number;
  amount: number | null;
  status: MachineSessionStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
  customer_name?: string | null;
  machine_name?: string;
  machine_number?: string;
};

export type Maintenance = {
  id: string;
  machine_id: string;
  type: string;
  description: string | null;
  cost: number;
  service_date: string;
  next_service_date: string | null;
  notes: string | null;
  created_at: string;
};

export type Expense = {
  id: string;
  category: string;
  description: string;
  amount: number;
  expense_date: string;
  mode: PaymentMode;
  account: LedgerAccount;
  notes: string | null;
  receipt_uri: string | null;
  voided: number;
  voided_at: string | null;
  created_at: string;
};

export type Setting = {
  key: string;
  value: string;
  updated_at: string;
};

export type AuditLog = {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: string | null;
  created_at: string;
};

export type DatabaseStats = {
  path: string;
  size: number;
  tables: { name: string; rows: number }[];
  schemaVersion: number;
};
