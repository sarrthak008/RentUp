import { getDatabase } from '@/database';
import type { BillingType, Item, StockTransaction, TrackingType } from '@/types/models';
import { nowIso } from '@/utils/dates';
import { uuid } from '@/utils/uuid';
import { logAudit } from './audit.repository';

export type ItemFilter = 'all' | 'low' | 'out' | 'archived';

export type ItemInput = {
  name: string;
  sku?: string | null;
  category_id?: string | null;
  description?: string | null;
  unit: string;
  tracking_type: TrackingType;
  rental_rate: number;
  billing_type: BillingType;
  min_stock_alert: number;
  opening_stock: number;
  unit_cost?: number | null;
};

export async function listItems(options?: {
  search?: string;
  categoryId?: string | null;
  filter?: ItemFilter;
  limit?: number;
}): Promise<Item[]> {
  const db = await getDatabase();
  const conditions: string[] = [];
  const params: (string | number)[] = [];
  const filter = options?.filter ?? 'all';
  if (filter === 'archived') {
    conditions.push('i.archived = 1');
  } else {
    conditions.push('i.archived = 0');
  }
  if (filter === 'low') {
    conditions.push('i.min_stock_alert > 0 AND i.available_stock <= i.min_stock_alert');
  } else if (filter === 'out') {
    conditions.push('i.available_stock = 0');
  }
  if (options?.search?.trim()) {
    conditions.push('(i.name LIKE ? OR i.sku LIKE ? OR i.description LIKE ?)');
    const search = `%${options.search.trim()}%`;
    params.push(search, search, search);
  }
  if (options?.categoryId) {
    conditions.push('i.category_id = ?');
    params.push(options.categoryId);
  }
  const limit = options?.limit ?? 500;
  return db.getAllAsync<Item>(
    `SELECT i.*, c.name as category_name FROM items i
     LEFT JOIN categories c ON c.id = i.category_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY i.name COLLATE NOCASE ASC LIMIT ?`,
    [...params, limit]
  );
}

export async function getItem(id: string): Promise<Item | null> {
  const db = await getDatabase();
  return db.getFirstAsync<Item>(
    `SELECT i.*, c.name as category_name FROM items i
     LEFT JOIN categories c ON c.id = i.category_id WHERE i.id = ?`,
    [id]
  );
}

export async function getItemStockHistory(itemId: string, limit = 100): Promise<StockTransaction[]> {
  const db = await getDatabase();
  return db.getAllAsync<StockTransaction>(
    'SELECT * FROM stock_transactions WHERE item_id = ? ORDER BY created_at DESC LIMIT ?',
    [itemId, limit]
  );
}

export async function createItem(input: ItemInput): Promise<string> {
  const db = await getDatabase();
  const id = uuid();
  const now = nowIso();
  const stock = Math.max(0, Math.floor(input.opening_stock));
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO items (
        id, name, sku, category_id, description, unit, tracking_type,
        total_stock, available_stock, rented_stock, damaged_stock, missing_stock,
        rental_rate, billing_type, min_stock_alert, archived, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, ?, ?, ?, 0, ?, ?)`,
      [
        id,
        input.name.trim(),
        input.sku?.trim() || null,
        input.category_id || null,
        input.description?.trim() || null,
        input.unit.trim() || 'pcs',
        input.tracking_type,
        stock,
        stock,
        input.rental_rate,
        input.billing_type,
        input.min_stock_alert,
        now,
        now,
      ]
    );
    if (stock > 0) {
      await db.runAsync(
        'INSERT INTO stock_transactions (id, item_id, type, quantity, unit_cost, reference_type, reference_id, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [uuid(), id, 'opening_stock', stock, input.unit_cost ?? null, 'item', id, 'Opening stock', now]
      );
    }
  });
  await logAudit('create', 'item', id, { name: input.name, opening_stock: stock });
  return id;
}

export async function updateItem(
  id: string,
  input: Omit<ItemInput, 'opening_stock' | 'unit_cost'>
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE items SET name = ?, sku = ?, category_id = ?, description = ?, unit = ?,
      tracking_type = ?, rental_rate = ?, billing_type = ?, min_stock_alert = ?, updated_at = ?
     WHERE id = ?`,
    [
      input.name.trim(),
      input.sku?.trim() || null,
      input.category_id || null,
      input.description?.trim() || null,
      input.unit.trim() || 'pcs',
      input.tracking_type,
      input.rental_rate,
      input.billing_type,
      input.min_stock_alert,
      nowIso(),
      id,
    ]
  );
  await logAudit('update', 'item', id, { name: input.name });
}

export async function addStock(
  itemId: string,
  quantity: number,
  unitCostPaise: number | null,
  notes?: string
): Promise<void> {
  if (!Number.isInteger(quantity) || quantity <= 0) throw new Error('Quantity must be a positive whole number.');
  const db = await getDatabase();
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    const item = await db.getFirstAsync<Item>('SELECT * FROM items WHERE id = ?', [itemId]);
    if (!item) throw new Error('Item not found.');
    await db.runAsync(
      'UPDATE items SET total_stock = total_stock + ?, available_stock = available_stock + ?, updated_at = ? WHERE id = ?',
      [quantity, quantity, now, itemId]
    );
    await db.runAsync(
      'INSERT INTO stock_transactions (id, item_id, type, quantity, unit_cost, reference_type, reference_id, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [uuid(), itemId, 'purchase', quantity, unitCostPaise, 'item', itemId, notes?.trim() || 'Stock purchase', now]
    );
  });
  await logAudit('stock_add', 'item', itemId, { quantity });
}

export async function adjustStock(itemId: string, delta: number, notes: string): Promise<void> {
  if (!Number.isInteger(delta) || delta === 0) throw new Error('Adjustment must be a non-zero whole number.');
  const db = await getDatabase();
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    const item = await db.getFirstAsync<Item>('SELECT * FROM items WHERE id = ?', [itemId]);
    if (!item) throw new Error('Item not found.');
    const newTotal = item.total_stock + delta;
    const reserved = item.rented_stock + item.damaged_stock + item.missing_stock;
    if (newTotal < reserved) {
      throw new Error(`Cannot remove stock that is currently rented, damaged or missing (${reserved}).`);
    }
    const newAvailable = newTotal - reserved;
    if (newAvailable < 0) throw new Error('Adjustment would make available stock negative.');
    await db.runAsync(
      'UPDATE items SET total_stock = ?, available_stock = ?, updated_at = ? WHERE id = ?',
      [newTotal, newAvailable, now, itemId]
    );
    await db.runAsync(
      'INSERT INTO stock_transactions (id, item_id, type, quantity, unit_cost, reference_type, reference_id, notes, created_at) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)',
      [uuid(), itemId, 'adjustment', Math.abs(delta), 'item', itemId, `${delta > 0 ? '+' : '-'}${Math.abs(delta)} — ${notes}`, now]
    );
  });
  await logAudit('stock_adjust', 'item', itemId, { delta, notes });
}

export async function setItemArchived(id: string, archived: boolean): Promise<void> {
  const db = await getDatabase();
  if (archived) {
    const item = await db.getFirstAsync<Item>('SELECT * FROM items WHERE id = ?', [id]);
    if (item && item.rented_stock > 0) throw new Error('Return all rented units before archiving this item.');
  }
  await db.runAsync('UPDATE items SET archived = ?, updated_at = ? WHERE id = ?', [
    archived ? 1 : 0,
    nowIso(),
    id,
  ]);
  await logAudit(archived ? 'archive' : 'restore', 'item', id);
}

export async function getInventoryTotals(): Promise<{
  items: number;
  total: number;
  available: number;
  rented: number;
  damaged: number;
  missing: number;
}> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{
    items: number;
    total: number;
    available: number;
    rented: number;
    damaged: number;
    missing: number;
  }>(`SELECT COUNT(*) as items, COALESCE(SUM(total_stock),0) as total,
      COALESCE(SUM(available_stock),0) as available, COALESCE(SUM(rented_stock),0) as rented,
      COALESCE(SUM(damaged_stock),0) as damaged, COALESCE(SUM(missing_stock),0) as missing
      FROM items WHERE archived = 0`);
  return row ?? { items: 0, total: 0, available: 0, rented: 0, damaged: 0, missing: 0 };
}
