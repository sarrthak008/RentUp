import type { SQLiteDatabase } from 'expo-sqlite';

import { getDatabase } from '@/database';
import { uuid } from '@/utils/uuid';
import { nowIso } from '@/utils/dates';

export async function logAudit(
  action: string,
  entityType: string,
  entityId: string | null,
  details?: Record<string, unknown> | string | null,
  dbOverride?: SQLiteDatabase
): Promise<void> {
  try {
    const db = dbOverride ?? (await getDatabase());
    await db.runAsync(
      'INSERT INTO audit_logs (id, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      [
        uuid(),
        action,
        entityType,
        entityId,
        typeof details === 'string' ? details : details ? JSON.stringify(details) : null,
        nowIso(),
      ]
    );
  } catch {
    // Auditing must never break the business operation.
  }
}

export async function listAuditLogs(limit = 50) {
  const db = await getDatabase();
  return db.getAllAsync(
    'SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?',
    [limit]
  );
}
