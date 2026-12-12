import * as SQLite from 'expo-sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';
import { File, Paths } from 'expo-file-system';

import { migrations } from '@/database/migrations';
import { SCHEMA_VERSION } from '@/database/schema/initial';
import type { DatabaseStats } from '@/types/models';

export const DATABASE_NAME = 'rentup.db';

let databasePromise: Promise<SQLiteDatabase> | null = null;

async function runMigrations(db: SQLiteDatabase) {
  const result = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = result?.user_version ?? 0;
  if (version >= SCHEMA_VERSION) return;

  for (const migration of migrations) {
    if (migration.version <= version) continue;
    await db.withTransactionAsync(async () => {
      await migration.up(db);
    });
    version = migration.version;
    await db.execAsync(`PRAGMA user_version = ${migration.version}`);
  }
}

async function openDatabase(): Promise<SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await runMigrations(db);
  return db;
}

export async function getDatabase(): Promise<SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = openDatabase().catch((error) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

export async function getDatabaseStats(): Promise<DatabaseStats> {
  const db = await getDatabase();
  const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const tableRows = await db.getAllAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
  );
  const tables: { name: string; rows: number }[] = [];
  for (const table of tableRows) {
    const count = await db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) as count FROM "${table.name}"`
    );
    tables.push({ name: table.name, rows: count?.count ?? 0 });
  }
  let size = 0;
  try {
    const file = new File(db.databasePath);
    size = file.size;
  } catch {
    size = 0;
  }
  return {
    path: db.databasePath,
    size,
    tables,
    schemaVersion: version?.user_version ?? 0,
  };
}

export async function closeDatabase(): Promise<void> {
  if (!databasePromise) return;
  const db = await databasePromise;
  await db.closeAsync();
  databasePromise = null;
}

export async function databaseDirectoryExists(): Promise<boolean> {
  return Paths.document.exists;
}
