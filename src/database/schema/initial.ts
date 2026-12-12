export const SCHEMA_VERSION = 1;

export const INITIAL_SCHEMA = `
CREATE TABLE IF NOT EXISTS firms (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  owner_name TEXT,
  mobile TEXT,
  whatsapp TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  pincode TEXT,
  logo_uri TEXT,
  gst_number TEXT,
  email TEXT,
  invoice_prefix TEXT NOT NULL DEFAULT 'INV',
  financial_year TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  color TEXT,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_categories_name ON categories(name);

CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  sku TEXT,
  category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
  description TEXT,
  unit TEXT NOT NULL DEFAULT 'pcs',
  tracking_type TEXT NOT NULL DEFAULT 'quantity' CHECK (tracking_type IN ('quantity','machine')),
  total_stock INTEGER NOT NULL DEFAULT 0,
  available_stock INTEGER NOT NULL DEFAULT 0,
  rented_stock INTEGER NOT NULL DEFAULT 0,
  damaged_stock INTEGER NOT NULL DEFAULT 0,
  missing_stock INTEGER NOT NULL DEFAULT 0,
  rental_rate INTEGER NOT NULL DEFAULT 0,
  billing_type TEXT NOT NULL DEFAULT 'daily' CHECK (billing_type IN ('hourly','daily','weekly','monthly','custom')),
  min_stock_alert INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_items_name ON items(name);
CREATE INDEX IF NOT EXISTS idx_items_sku ON items(sku);
CREATE INDEX IF NOT EXISTS idx_items_category ON items(category_id);
CREATE INDEX IF NOT EXISTS idx_items_available ON items(available_stock, min_stock_alert);

CREATE TABLE IF NOT EXISTS stock_transactions (
  id TEXT PRIMARY KEY NOT NULL,
  item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('opening_stock','purchase','rental_issue','rental_return','damage','missing','adjustment')),
  quantity INTEGER NOT NULL,
  unit_cost INTEGER,
  reference_type TEXT,
  reference_id TEXT,
  notes TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_stock_item ON stock_transactions(item_id, created_at);
CREATE INDEX IF NOT EXISTS idx_stock_reference ON stock_transactions(reference_type, reference_id);

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  phone TEXT,
  whatsapp TEXT,
  address TEXT,
  company_name TEXT,
  gst_number TEXT,
  notes TEXT,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(name);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);

CREATE TABLE IF NOT EXISTS sites (
  id TEXT PRIMARY KEY NOT NULL,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  address TEXT,
  contact_person TEXT,
  contact_number TEXT,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sites_customer ON sites(customer_id);

CREATE TABLE IF NOT EXISTS rentals (
  id TEXT PRIMARY KEY NOT NULL,
  rental_number TEXT NOT NULL UNIQUE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  site_id TEXT REFERENCES sites(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','partially_returned','returned','cancelled')),
  start_date TEXT NOT NULL,
  expected_return_date TEXT,
  billing_type TEXT NOT NULL DEFAULT 'daily' CHECK (billing_type IN ('hourly','daily','weekly','monthly','custom')),
  notes TEXT,
  advance_paid INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rentals_customer ON rentals(customer_id, created_at);
CREATE INDEX IF NOT EXISTS idx_rentals_status ON rentals(status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_rentals_number ON rentals(rental_number);

CREATE TABLE IF NOT EXISTS rental_items (
  id TEXT PRIMARY KEY NOT NULL,
  rental_id TEXT NOT NULL REFERENCES rentals(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
  item_name TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'pcs',
  quantity INTEGER NOT NULL,
  returned_quantity INTEGER NOT NULL DEFAULT 0,
  damaged_quantity INTEGER NOT NULL DEFAULT 0,
  missing_quantity INTEGER NOT NULL DEFAULT 0,
  rate INTEGER NOT NULL,
  billing_type TEXT NOT NULL,
  units INTEGER NOT NULL DEFAULT 1,
  line_total INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rental_items_rental ON rental_items(rental_id);
CREATE INDEX IF NOT EXISTS idx_rental_items_item ON rental_items(item_id);

CREATE TABLE IF NOT EXISTS equipment_movements (
  id TEXT PRIMARY KEY NOT NULL,
  rental_id TEXT NOT NULL REFERENCES rentals(id) ON DELETE CASCADE,
  rental_item_id TEXT REFERENCES rental_items(id) ON DELETE SET NULL,
  item_id TEXT NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
  type TEXT NOT NULL CHECK (type IN ('issue','return','damage','missing','adjustment')),
  quantity INTEGER NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_equipment_movements_rental ON equipment_movements(rental_id, created_at);

CREATE TABLE IF NOT EXISTS returns (
  id TEXT PRIMARY KEY NOT NULL,
  rental_id TEXT NOT NULL REFERENCES rentals(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  return_date TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_returns_rental ON returns(rental_id);
CREATE INDEX IF NOT EXISTS idx_returns_customer ON returns(customer_id, return_date);

CREATE TABLE IF NOT EXISTS return_items (
  id TEXT PRIMARY KEY NOT NULL,
  return_id TEXT NOT NULL REFERENCES returns(id) ON DELETE CASCADE,
  rental_item_id TEXT NOT NULL REFERENCES rental_items(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES items(id) ON DELETE RESTRICT,
  returned_quantity INTEGER NOT NULL DEFAULT 0,
  damaged_quantity INTEGER NOT NULL DEFAULT 0,
  missing_quantity INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_return_items_return ON return_items(return_id);

CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY NOT NULL,
  invoice_number TEXT NOT NULL UNIQUE,
  rental_id TEXT REFERENCES rentals(id) ON DELETE SET NULL,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  issue_date TEXT NOT NULL,
  due_date TEXT,
  subtotal INTEGER NOT NULL DEFAULT 0,
  tax_rate REAL NOT NULL DEFAULT 0,
  tax_amount INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL DEFAULT 0,
  amount_paid INTEGER NOT NULL DEFAULT 0,
  balance INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','partial','paid','overdue','cancelled')),
  terms TEXT,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_invoices_customer ON invoices(customer_id, issue_date);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status, due_date);
CREATE UNIQUE INDEX IF NOT EXISTS idx_invoices_number ON invoices(invoice_number);

CREATE TABLE IF NOT EXISTS invoice_items (
  id TEXT PRIMARY KEY NOT NULL,
  invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  item_id TEXT REFERENCES items(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  rate INTEGER NOT NULL DEFAULT 0,
  units INTEGER NOT NULL DEFAULT 1,
  amount INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON invoice_items(invoice_id);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY NOT NULL,
  receipt_number TEXT NOT NULL UNIQUE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  rental_id TEXT REFERENCES rentals(id) ON DELETE SET NULL,
  invoice_id TEXT REFERENCES invoices(id) ON DELETE SET NULL,
  amount INTEGER NOT NULL,
  payment_date TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('cash','upi','bank','cheque','other')),
  reference TEXT,
  notes TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_payments_customer ON payments(customer_id, payment_date);
CREATE INDEX IF NOT EXISTS idx_payments_invoice ON payments(invoice_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_receipt ON payments(receipt_number);

CREATE TABLE IF NOT EXISTS financial_transactions (
  id TEXT PRIMARY KEY NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income','expense','refund')),
  account TEXT NOT NULL CHECK (account IN ('cash','bank')),
  amount INTEGER NOT NULL,
  payment_mode TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT,
  reference_type TEXT,
  reference_id TEXT,
  transaction_date TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fin_type ON financial_transactions(type, transaction_date);
CREATE INDEX IF NOT EXISTS idx_fin_account ON financial_transactions(account);
CREATE INDEX IF NOT EXISTS idx_fin_reference ON financial_transactions(reference_type, reference_id);

CREATE TABLE IF NOT EXISTS machines (
  id TEXT PRIMARY KEY NOT NULL,
  item_id TEXT REFERENCES items(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  machine_number TEXT NOT NULL UNIQUE,
  purchase_date TEXT,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available','rented','maintenance','retired')),
  hour_meter REAL NOT NULL DEFAULT 0,
  hourly_rate INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_machines_item ON machines(item_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_machines_number ON machines(machine_number);

CREATE TABLE IF NOT EXISTS machine_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  machine_id TEXT NOT NULL REFERENCES machines(id) ON DELETE CASCADE,
  customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
  rental_id TEXT REFERENCES rentals(id) ON DELETE SET NULL,
  invoice_id TEXT REFERENCES invoices(id) ON DELETE SET NULL,
  start_at TEXT NOT NULL,
  end_at TEXT,
  start_meter REAL NOT NULL DEFAULT 0,
  end_meter REAL,
  total_hours REAL,
  hourly_rate INTEGER NOT NULL DEFAULT 0,
  amount INTEGER,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','cancelled')),
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_machine_sessions_machine ON machine_sessions(machine_id, start_at);
CREATE INDEX IF NOT EXISTS idx_machine_sessions_customer ON machine_sessions(customer_id);

CREATE TABLE IF NOT EXISTS maintenance (
  id TEXT PRIMARY KEY NOT NULL,
  machine_id TEXT NOT NULL REFERENCES machines(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  description TEXT,
  cost INTEGER NOT NULL DEFAULT 0,
  service_date TEXT NOT NULL,
  next_service_date TEXT,
  notes TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_maintenance_machine ON maintenance(machine_id, service_date);

CREATE TABLE IF NOT EXISTS expenses (
  id TEXT PRIMARY KEY NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  amount INTEGER NOT NULL,
  expense_date TEXT NOT NULL,
  mode TEXT NOT NULL,
  account TEXT NOT NULL CHECK (account IN ('cash','bank')),
  notes TEXT,
  receipt_uri TEXT,
  voided INTEGER NOT NULL DEFAULT 0,
  voided_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date);
CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type, entity_id);
`;
