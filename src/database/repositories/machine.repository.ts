import { getDatabase } from '@/database';
import type {
  Customer,
  Machine,
  MachineSession,
  MachineStatus,
  Maintenance,
} from '@/types/models';
import { addDaysIso, nowIso } from '@/utils/dates';
import { uuid } from '@/utils/uuid';
import { nextDocumentNumber } from '@/services/calculations';
import { logAudit } from './audit.repository';
import { getFirm } from './firm.repository';
import { getSettings } from './settings.repository';

export type MachineInput = {
  name: string;
  machine_number: string;
  item_id?: string | null;
  purchase_date?: string | null;
  status: MachineStatus;
  hour_meter: number;
  hourly_rate: number;
  notes?: string | null;
};

export type MachineDetail = {
  machine: Machine;
  sessions: MachineSession[];
  maintenance: Maintenance[];
  activeSession: MachineSession | null;
  customer: Customer | null;
};

export async function listMachines(search?: string): Promise<Machine[]> {
  const db = await getDatabase();
  const condition = search?.trim() ? 'WHERE m.name LIKE ? OR m.machine_number LIKE ?' : '';
  const params = search?.trim() ? [`%${search.trim()}%`, `%${search.trim()}%`] : [];
  return db.getAllAsync<Machine>(
    `SELECT m.*, i.name as item_name FROM machines m
     LEFT JOIN items i ON i.id = m.item_id ${condition}
     ORDER BY m.name COLLATE NOCASE ASC LIMIT 500`,
    params
  );
}

export async function getMachineDetail(id: string): Promise<MachineDetail | null> {
  const db = await getDatabase();
  const machine = await db.getFirstAsync<Machine>(
    `SELECT m.*, i.name as item_name FROM machines m LEFT JOIN items i ON i.id = m.item_id WHERE m.id = ?`,
    [id]
  );
  if (!machine) return null;
  const sessions = await db.getAllAsync<MachineSession>(
    `SELECT s.*, c.name as customer_name FROM machine_sessions s
     LEFT JOIN customers c ON c.id = s.customer_id
     WHERE s.machine_id = ? ORDER BY s.start_at DESC`,
    [id]
  );
  const maintenance = await db.getAllAsync<Maintenance>(
    'SELECT * FROM maintenance WHERE machine_id = ? ORDER BY service_date DESC',
    [id]
  );
  const activeSession = sessions.find((session) => session.status === 'active') ?? null;
  const customer = activeSession?.customer_id
    ? await db.getFirstAsync<Customer>('SELECT * FROM customers WHERE id = ?', [activeSession.customer_id])
    : null;
  return { machine, sessions, maintenance, activeSession, customer };
}

export async function createMachine(input: MachineInput): Promise<string> {
  const db = await getDatabase();
  const id = uuid();
  const now = nowIso();
  await db.runAsync(
    `INSERT INTO machines (id, item_id, name, machine_number, purchase_date, status, hour_meter,
      hourly_rate, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.item_id || null,
      input.name.trim(),
      input.machine_number.trim(),
      input.purchase_date || null,
      input.status,
      input.hour_meter,
      input.hourly_rate,
      input.notes?.trim() || null,
      now,
      now,
    ]
  );
  await logAudit('create', 'machine', id, { machine_number: input.machine_number });
  return id;
}

export async function updateMachine(id: string, input: MachineInput): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE machines SET item_id = ?, name = ?, machine_number = ?, purchase_date = ?, status = ?,
      hour_meter = ?, hourly_rate = ?, notes = ?, updated_at = ? WHERE id = ?`,
    [
      input.item_id || null,
      input.name.trim(),
      input.machine_number.trim(),
      input.purchase_date || null,
      input.status,
      input.hour_meter,
      input.hourly_rate,
      input.notes?.trim() || null,
      nowIso(),
      id,
    ]
  );
  await logAudit('update', 'machine', id, { machine_number: input.machine_number });
}

export async function addMaintenance(input: {
  machine_id: string;
  type: string;
  description?: string | null;
  cost: number;
  service_date: string;
  next_service_date?: string | null;
  notes?: string | null;
}): Promise<string> {
  const db = await getDatabase();
  const id = uuid();
  await db.runAsync(
    `INSERT INTO maintenance (id, machine_id, type, description, cost, service_date, next_service_date, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.machine_id,
      input.type.trim(),
      input.description?.trim() || null,
      input.cost,
      input.service_date,
      input.next_service_date || null,
      input.notes?.trim() || null,
      nowIso(),
    ]
  );
  await logAudit('maintenance', 'machine', input.machine_id, { type: input.type, cost: input.cost });
  return id;
}

export async function startMachineSession(input: {
  machine_id: string;
  customer_id?: string | null;
  start_at: string;
  start_meter: number;
  hourly_rate: number;
  notes?: string | null;
}): Promise<string> {
  const db = await getDatabase();
  const now = nowIso();
  const id = uuid();
  await db.withTransactionAsync(async () => {
    const machine = await db.getFirstAsync<Machine>('SELECT * FROM machines WHERE id = ?', [
      input.machine_id,
    ]);
    if (!machine) throw new Error('Machine not found.');
    if (machine.status === 'retired') throw new Error('This machine is retired.');
    if (machine.status === 'maintenance') throw new Error('Finish maintenance before starting a session.');
    const active = await db.getFirstAsync<MachineSession>(
      "SELECT * FROM machine_sessions WHERE machine_id = ? AND status = 'active'",
      [input.machine_id]
    );
    if (active) throw new Error('This machine already has an active session.');
    await db.runAsync(
      `INSERT INTO machine_sessions (id, machine_id, customer_id, start_at, start_meter, end_meter,
        total_hours, hourly_rate, amount, status, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, NULL, NULL, ?, NULL, 'active', ?, ?, ?)`,
      [
        id,
        input.machine_id,
        input.customer_id || null,
        input.start_at,
        input.start_meter,
        input.hourly_rate,
        input.notes?.trim() || null,
        now,
        now,
      ]
    );
    await db.runAsync("UPDATE machines SET status = 'rented', updated_at = ? WHERE id = ?", [
      now,
      input.machine_id,
    ]);
  });
  await logAudit('session_start', 'machine', input.machine_id, { session_id: id });
  return id;
}

export async function completeMachineSession(
  sessionId: string,
  input: { end_at: string; end_meter: number; notes?: string | null }
): Promise<number> {
  const db = await getDatabase();
  const now = nowIso();
  let amount = 0;
  await db.withTransactionAsync(async () => {
    const session = await db.getFirstAsync<MachineSession>(
      'SELECT * FROM machine_sessions WHERE id = ?',
      [sessionId]
    );
    if (!session) throw new Error('Session not found.');
    if (session.status !== 'active') throw new Error('This session is not active.');
    if (input.end_meter < session.start_meter) {
      throw new Error('End meter reading cannot be less than the start reading.');
    }
    const start = new Date(session.start_at).getTime();
    const end = new Date(input.end_at).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
      throw new Error('End date must be after the start date.');
    }
    const hours = Math.max(0, (end - start) / (60 * 60 * 1000));
    amount = Math.round(session.hourly_rate * hours);
    await db.runAsync(
      `UPDATE machine_sessions SET end_at = ?, end_meter = ?, total_hours = ?, amount = ?,
        status = 'completed', notes = COALESCE(?, notes), updated_at = ? WHERE id = ?`,
      [input.end_at, input.end_meter, Number(hours.toFixed(2)), amount, input.notes?.trim() || null, now, sessionId]
    );
    await db.runAsync(
      "UPDATE machines SET status = 'available', hour_meter = MAX(hour_meter, ?), updated_at = ? WHERE id = ?",
      [input.end_meter, now, session.machine_id]
    );
  });
  await logAudit('session_complete', 'machine_session', sessionId, { amount });
  return amount;
}

export async function generateMachineInvoice(sessionId: string): Promise<string> {
  const db = await getDatabase();
  const now = nowIso();
  const settings = await getSettings();
  const firm = await getFirm();
  let invoiceId = '';

  await db.withTransactionAsync(async () => {
    const session = await db.getFirstAsync<MachineSession>(
      'SELECT * FROM machine_sessions WHERE id = ?',
      [sessionId]
    );
    if (!session) throw new Error('Session not found.');
    if (session.status !== 'completed') throw new Error('Complete the session before invoicing.');
    if (session.invoice_id) throw new Error('This session has already been invoiced.');
    if (!session.customer_id) throw new Error('Assign a customer to the session before invoicing.');
    if (!session.amount || session.amount <= 0) throw new Error('This session has no billable amount.');
    const machine = await db.getFirstAsync<Machine>('SELECT * FROM machines WHERE id = ?', [
      session.machine_id,
    ]);
    if (!machine) throw new Error('Machine not found.');

    const year = new Date(session.end_at ?? now).getFullYear();
    const prefix = firm?.invoice_prefix || 'INV';
    const rows = await db.getAllAsync<{ invoice_number: string }>(
      'SELECT invoice_number FROM invoices WHERE invoice_number LIKE ?',
      [`${prefix.toUpperCase()}-${year}-%`]
    );
    const invoiceNumber = nextDocumentNumber(
      prefix,
      year,
      rows.map((row) => row.invoice_number)
    );
    const dueDays = Number.parseInt(settings.invoice_due_days, 10) || 7;
    invoiceId = uuid();
    const amount = session.amount;
    await db.runAsync(
      `INSERT INTO invoices (id, invoice_number, rental_id, customer_id, issue_date, due_date, subtotal,
        tax_rate, tax_amount, total, amount_paid, balance, status, terms, notes, created_at, updated_at)
       VALUES (?, ?, NULL, ?, ?, ?, ?, 0, 0, ?, 0, ?, 'pending', ?, ?, ?, ?)`,
      [
        invoiceId,
        invoiceNumber,
        session.customer_id,
        (session.end_at ?? now).slice(0, 10),
        addDaysIso(dueDays),
        amount,
        amount,
        amount,
        settings.invoice_terms || null,
        `Machine session — ${machine.machine_number}`,
        now,
        now,
      ]
    );
    await db.runAsync(
      `INSERT INTO invoice_items (id, invoice_id, item_id, description, quantity, rate, units, amount, created_at)
       VALUES (?, ?, NULL, ?, 1, ?, 1, ?, ?)`,
      [
        uuid(),
        invoiceId,
        `${machine.name} (${machine.machine_number}) — ${session.total_hours ?? 0} hrs @ meter rate`,
        amount,
        amount,
        now,
      ]
    );
    await db.runAsync('UPDATE machine_sessions SET invoice_id = ?, updated_at = ? WHERE id = ?', [
      invoiceId,
      now,
      sessionId,
    ]);
    await logAudit('invoice', 'machine_session', sessionId, { invoice_id: invoiceId, amount });
  });

  return invoiceId;
}

export async function deleteMachine(id: string): Promise<void> {
  const db = await getDatabase();
  const active = await db.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) as count FROM machine_sessions WHERE machine_id = ? AND status = 'active'",
    [id]
  );
  if ((active?.count ?? 0) > 0) throw new Error('Complete the active session before deleting this machine.');
  await db.runAsync('DELETE FROM machines WHERE id = ?', [id]);
  await logAudit('delete', 'machine', id);
}
