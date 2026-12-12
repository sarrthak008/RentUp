import { getDatabase } from '@/database';
import type { Category } from '@/types/models';
import { nowIso } from '@/utils/dates';
import { uuid } from '@/utils/uuid';
import { logAudit } from './audit.repository';

export async function listCategories(options?: { search?: string; includeArchived?: boolean }): Promise<Category[]> {
  const db = await getDatabase();
  const search = options?.search?.trim() ?? '';
  const includeArchived = options?.includeArchived ?? false;
  const conditions = [includeArchived ? '1=1' : 'c.archived = 0'];
  const params: (string | number)[] = [];
  if (search) {
    conditions.push('(c.name LIKE ? OR c.description LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  return db.getAllAsync<Category>(
    `SELECT c.*, (SELECT COUNT(*) FROM items i WHERE i.category_id = c.id AND i.archived = 0) as item_count
     FROM categories c WHERE ${conditions.join(' AND ')} ORDER BY c.name COLLATE NOCASE ASC`,
    params
  );
}

export async function getCategory(id: string): Promise<Category | null> {
  const db = await getDatabase();
  return db.getFirstAsync<Category>('SELECT * FROM categories WHERE id = ?', [id]);
}

export async function createCategory(input: { name: string; description?: string | null; color?: string | null }): Promise<string> {
  const db = await getDatabase();
  const id = uuid();
  const now = nowIso();
  await db.runAsync(
    'INSERT INTO categories (id, name, description, color, archived, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)',
    [id, input.name.trim(), input.description?.trim() || null, input.color || null, now, now]
  );
  await logAudit('create', 'category', id, { name: input.name });
  return id;
}

export async function updateCategory(
  id: string,
  input: { name: string; description?: string | null; color?: string | null }
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE categories SET name = ?, description = ?, color = ?, updated_at = ? WHERE id = ?',
    [input.name.trim(), input.description?.trim() || null, input.color || null, nowIso(), id]
  );
  await logAudit('update', 'category', id, { name: input.name });
}

export async function setCategoryArchived(id: string, archived: boolean): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('UPDATE categories SET archived = ?, updated_at = ? WHERE id = ?', [
    archived ? 1 : 0,
    nowIso(),
    id,
  ]);
  await logAudit(archived ? 'archive' : 'restore', 'category', id);
}
