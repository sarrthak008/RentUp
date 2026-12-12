import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';

import { getDatabase } from '@/database';
import { getFirm } from '@/database/repositories/firm.repository';
import { getSettings, setSetting } from '@/database/repositories/settings.repository';
import { SCHEMA_VERSION } from '@/database/schema/initial';
import type {
  BackupFile,
  BackupTableName,
  BackupValidation,
  ImportMode,
  ImportSummary,
} from '@/types/domain';
import { logAudit } from '@/database/repositories/audit.repository';
import { nowIso, timestampForFile } from '@/utils/dates';
import { uuid } from '@/utils/uuid';

const APP_NAME = 'RentUp Rental Manager';
const APP_ID = 'com.rentup.rentalmanager';

export const BACKUP_TABLES: { name: BackupTableName; pk: string }[] = [
  { name: 'firms', pk: 'id' },
  { name: 'categories', pk: 'id' },
  { name: 'items', pk: 'id' },
  { name: 'customers', pk: 'id' },
  { name: 'sites', pk: 'id' },
  { name: 'rentals', pk: 'id' },
  { name: 'rental_items', pk: 'id' },
  { name: 'equipment_movements', pk: 'id' },
  { name: 'returns', pk: 'id' },
  { name: 'return_items', pk: 'id' },
  // Stock transactions are exported after returns so merge can remap their
  // reference ids to the newly created rental / return / item rows.
  { name: 'stock_transactions', pk: 'id' },
  { name: 'invoices', pk: 'id' },
  { name: 'invoice_items', pk: 'id' },
  { name: 'payments', pk: 'id' },
  { name: 'financial_transactions', pk: 'id' },
  { name: 'machines', pk: 'id' },
  { name: 'machine_sessions', pk: 'id' },
  { name: 'maintenance', pk: 'id' },
  { name: 'expenses', pk: 'id' },
  { name: 'settings', pk: 'key' },
  { name: 'audit_logs', pk: 'id' },
];

const REQUIRED_TABLES: BackupTableName[] = [
  'firms',
  'categories',
  'items',
  'customers',
  'sites',
  'rentals',
  'rental_items',
  'invoices',
  'invoice_items',
  'payments',
  'financial_transactions',
  'expenses',
  'settings',
];

const RELATIONSHIPS: {
  table: BackupTableName;
  field: string;
  target: BackupTableName;
  nullable?: boolean;
}[] = [
  { table: 'items', field: 'category_id', target: 'categories', nullable: true },
  { table: 'stock_transactions', field: 'item_id', target: 'items' },
  { table: 'sites', field: 'customer_id', target: 'customers' },
  { table: 'rentals', field: 'customer_id', target: 'customers' },
  { table: 'rentals', field: 'site_id', target: 'sites', nullable: true },
  { table: 'rental_items', field: 'rental_id', target: 'rentals' },
  { table: 'rental_items', field: 'item_id', target: 'items' },
  { table: 'equipment_movements', field: 'rental_id', target: 'rentals' },
  { table: 'equipment_movements', field: 'item_id', target: 'items' },
  { table: 'equipment_movements', field: 'rental_item_id', target: 'rental_items', nullable: true },
  { table: 'returns', field: 'rental_id', target: 'rentals' },
  { table: 'returns', field: 'customer_id', target: 'customers' },
  { table: 'return_items', field: 'return_id', target: 'returns' },
  { table: 'return_items', field: 'rental_item_id', target: 'rental_items' },
  { table: 'return_items', field: 'item_id', target: 'items' },
  { table: 'invoices', field: 'customer_id', target: 'customers' },
  { table: 'invoices', field: 'rental_id', target: 'rentals', nullable: true },
  { table: 'invoice_items', field: 'invoice_id', target: 'invoices' },
  { table: 'invoice_items', field: 'item_id', target: 'items', nullable: true },
  { table: 'payments', field: 'customer_id', target: 'customers' },
  { table: 'payments', field: 'invoice_id', target: 'invoices', nullable: true },
  { table: 'payments', field: 'rental_id', target: 'rentals', nullable: true },
  { table: 'machines', field: 'item_id', target: 'items', nullable: true },
  { table: 'machine_sessions', field: 'machine_id', target: 'machines' },
  { table: 'machine_sessions', field: 'customer_id', target: 'customers', nullable: true },
  { table: 'machine_sessions', field: 'invoice_id', target: 'invoices', nullable: true },
  { table: 'machine_sessions', field: 'rental_id', target: 'rentals', nullable: true },
  { table: 'maintenance', field: 'machine_id', target: 'machines' },
];

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export async function exportBackupObject(): Promise<BackupFile> {
  const db = await getDatabase();
  const data = {} as Record<BackupTableName, Record<string, unknown>[]>;
  for (const table of BACKUP_TABLES) {
    data[table.name] = await db.getAllAsync<Record<string, unknown>>(`SELECT * FROM "${table.name}"`);
  }
  const firm = await getFirm();
  return {
    appName: APP_NAME,
    appId: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    appVersion: Constants.expoConfig?.version ?? '1.0.0',
    exportedAt: nowIso(),
    currency: 'INR',
    firm: firm ? { ...firm } : null,
    note: 'This JSON backup contains all business records. Logo and receipt image files are stored separately on the device; URIs are included but the image bytes are not embedded.',
    data,
  };
}

export async function createBackupFile(options?: { share?: boolean }): Promise<{
  uri: string;
  backup: BackupFile;
  size: number;
}> {
  const backup = await exportBackupObject();
  const directory = new Directory(Paths.document, 'backups');
  if (!directory.exists) directory.create();
  const file = new File(directory, `rentup-backup-${timestampForFile()}.json`);
  if (!file.exists) file.create();
  await file.write(JSON.stringify(backup, null, 2));
  const verified = new File(file.uri);
  if (!verified.exists || verified.size === 0) {
    throw new Error('The backup file could not be verified after writing.');
  }
  await setSetting('last_backup_at', backup.exportedAt);
  if (options?.share !== false) {
    await shareFile(file.uri, 'application/json', 'RentUp backup');
  }
  return { uri: file.uri, backup, size: verified.size };
}

export async function shareFile(uri: string, mimeType: string, title: string): Promise<void> {
  const available = await Sharing.isAvailableAsync();
  if (!available) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(uri, { mimeType, dialogTitle: title });
}

export async function pickBackupFile(): Promise<{ uri: string; name: string } | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/json', 'text/plain'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets[0]) return null;
  return { uri: result.assets[0].uri, name: result.assets[0].name };
}

export async function readAndValidateBackup(uri: string): Promise<BackupValidation> {
  const file = new File(uri);
  const text = await file.text();
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return {
      valid: false,
      errors: ['The selected file is not valid JSON.'],
      warnings: [],
      counts: {},
      totalRecords: 0,
      metadata: {},
    };
  }
  return validateBackupObject(raw);
}

export function validateBackupObject(raw: unknown): BackupValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  const counts: Partial<Record<BackupTableName, number>> = {};
  const metadata: BackupValidation['metadata'] = {};

  if (!isObject(raw)) {
    return { valid: false, errors: ['Backup must be a JSON object.'], warnings, counts, totalRecords: 0, metadata };
  }

  const appName = typeof raw.appName === 'string' ? raw.appName : undefined;
  const appId = typeof raw.appId === 'string' ? raw.appId : undefined;
  const schemaVersion = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : undefined;
  metadata.appName = appName;
  metadata.schemaVersion = schemaVersion;

  if (appId !== APP_ID && !(appName && /rentup|rental manager/i.test(appName))) {
    errors.push('This file does not appear to be a RentUp backup (missing app identifier).');
  }
  if (!schemaVersion || !Number.isInteger(schemaVersion) || schemaVersion < 1) {
    errors.push('Backup schema version is missing or invalid.');
  } else if (schemaVersion > SCHEMA_VERSION) {
    errors.push(
      `Backup schema v${schemaVersion} is newer than this app (v${SCHEMA_VERSION}). Update the app before importing.`
    );
  }
  if (!isObject(raw.data)) {
    errors.push('Backup data section is missing.');
    return { valid: false, errors, warnings, counts, totalRecords: 0, metadata };
  }

  const data = raw.data;
  for (const required of REQUIRED_TABLES) {
    if (!Array.isArray(data[required])) errors.push(`Missing required table: ${required}.`);
  }

  const idSets = new Map<BackupTableName, Set<string>>();
  let totalRecords = 0;
  for (const table of BACKUP_TABLES) {
    const rows = data[table.name];
    if (rows === undefined) {
      counts[table.name] = 0;
      idSets.set(table.name, new Set());
      continue;
    }
    if (!Array.isArray(rows)) {
      errors.push(`${table.name} must be an array.`);
      continue;
    }
    counts[table.name] = rows.length;
    totalRecords += rows.length;
    const ids = new Set<string>();
    rows.forEach((row, index) => {
      if (!isObject(row)) {
        errors.push(`${table.name}[${index}] is not an object.`);
        return;
      }
      const id = row[table.pk];
      if (typeof id !== 'string' || !id.trim()) {
        errors.push(`${table.name}[${index}] is missing a valid ${table.pk}.`);
        return;
      }
      if (ids.has(id)) errors.push(`${table.name} contains duplicate ${table.pk} "${id}".`);
      ids.add(id);
      for (const [key, value] of Object.entries(row)) {
        if (value !== null && typeof value === 'object') {
          errors.push(`${table.name}[${index}].${key} must be a primitive value.`);
        }
      }
    });
    idSets.set(table.name, ids);
  }

  for (const relationship of RELATIONSHIPS) {
    const rows = data[relationship.table];
    if (!Array.isArray(rows)) continue;
    const targetIds = idSets.get(relationship.target) ?? new Set();
    rows.forEach((row, index) => {
      if (!isObject(row)) return;
      const value = row[relationship.field];
      if (value === null || value === undefined || value === '') {
        if (!relationship.nullable) {
          errors.push(`${relationship.table}[${index}].${relationship.field} is required.`);
        }
        return;
      }
      if (typeof value !== 'string' || !targetIds.has(value)) {
        errors.push(
          `${relationship.table}[${index}].${relationship.field} references a missing ${relationship.target} record.`
        );
      }
    });
  }

  const uniqueChecks: { table: BackupTableName; field: string }[] = [
    { table: 'rentals', field: 'rental_number' },
    { table: 'invoices', field: 'invoice_number' },
    { table: 'payments', field: 'receipt_number' },
    { table: 'machines', field: 'machine_number' },
    { table: 'settings', field: 'key' },
  ];
  for (const check of uniqueChecks) {
    const rows = data[check.table];
    if (!Array.isArray(rows)) continue;
    const seen = new Set<string>();
    rows.forEach((row, index) => {
      if (!isObject(row)) return;
      const value = row[check.field];
      if (value === null || value === undefined) return;
      const key = String(value);
      if (seen.has(key)) errors.push(`${check.table}[${index}].${check.field} duplicates "${key}".`);
      seen.add(key);
    });
  }

  const firms = data.firms;
  if (Array.isArray(firms) && firms.length === 0) {
    warnings.push('Backup has no firm profile. Business setup may be required after import.');
  } else if (Array.isArray(firms) && isObject(firms[0]) && typeof firms[0].name === 'string') {
    metadata.firmName = firms[0].name;
  }
  if (typeof raw.exportedAt === 'string') metadata.exportedAt = raw.exportedAt;
  const optionalMissing = BACKUP_TABLES.map((t) => t.name).filter(
    (name) => data[name] === undefined && !REQUIRED_TABLES.includes(name)
  );
  if (optionalMissing.length) warnings.push(`Optional tables not present: ${optionalMissing.join(', ')}.`);

  return {
    valid: errors.length === 0,
    errors: [...new Set(errors)],
    warnings,
    counts,
    totalRecords,
    metadata,
    backup: errors.length === 0 ? (raw as unknown as BackupFile) : undefined,
  };
}

function normalizeValue(value: unknown): string | number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  return String(value);
}

async function tableColumns(db: SQLiteDatabase): Promise<Map<string, Set<string>>> {
  const map = new Map<string, Set<string>>();
  for (const table of BACKUP_TABLES) {
    const rows = await db.getAllAsync<{ name: string }>(`PRAGMA table_info("${table.name}")`);
    map.set(table.name, new Set(rows.map((row) => row.name)));
  }
  return map;
}

async function insertBackupRow(
  db: SQLiteDatabase,
  table: BackupTableName,
  row: Record<string, unknown>,
  columns: Set<string>
) {
  const keys = Object.keys(row).filter((key) => columns.has(key));
  if (!keys.length) throw new Error(`No valid columns found for ${table} record.`);
  const sql = `INSERT INTO "${table}" (${keys.map((key) => `"${key}"`).join(', ')}) VALUES (${keys
    .map(() => '?')
    .join(', ')})`;
  await db.runAsync(sql, keys.map((key) => normalizeValue(row[key])));
}

async function deleteAllBusinessData(db: SQLiteDatabase) {
  for (const table of [...BACKUP_TABLES].reverse()) {
    await db.runAsync(`DELETE FROM "${table.name}"`);
  }
}

async function countTable(db: SQLiteDatabase, table: BackupTableName): Promise<number> {
  const row = await db.getFirstAsync<{ count: number }>(`SELECT COUNT(*) as count FROM "${table}"`);
  return row?.count ?? 0;
}

export async function importBackup(
  backup: BackupFile,
  mode: ImportMode,
  onProgress?: (message: string) => void
): Promise<ImportSummary> {
  const validation = validateBackupObject(backup);
  if (!validation.valid) {
    throw new Error(validation.errors.slice(0, 3).join(' '));
  }

  onProgress?.('Creating a safety backup…');
  const safety = await createBackupFile({ share: false });
  const safetyFile = new File(safety.uri);
  if (!safetyFile.exists || safetyFile.size === 0) {
    throw new Error('Safety backup failed. Import cancelled before changing data.');
  }

  const db = await getDatabase();
  const columns = await tableColumns(db);
  const summary: ImportSummary = {
    mode,
    inserted: 0,
    skipped: 0,
    warnings: [...validation.warnings],
    safetyBackupUri: safety.uri,
    tables: {},
  };

  if (mode === 'replace') {
    onProgress?.('Replacing business data…');
    await db.withTransactionAsync(async () => {
      await deleteAllBusinessData(db);
      for (const table of BACKUP_TABLES) {
        const rows = backup.data[table.name] ?? [];
        for (const row of rows) {
          await insertBackupRow(db, table.name, row, columns.get(table.name) ?? new Set());
        }
        summary.tables[table.name] = rows.length;
        summary.inserted += rows.length;
      }
      for (const table of BACKUP_TABLES) {
        const expected = (backup.data[table.name] ?? []).length;
        const actual = await countTable(db, table.name);
        if (actual !== expected) {
          throw new Error(`Verification failed for ${table.name}: expected ${expected}, found ${actual}.`);
        }
      }
    });
  } else {
    onProgress?.('Merging records…');
    await db.withTransactionAsync(async () => {
      const existingIds = new Map<BackupTableName, Set<string>>();
      for (const table of BACKUP_TABLES) {
        const rows = await db.getAllAsync<Record<string, string>>(`SELECT "${table.pk}" as id FROM "${table.name}"`);
        existingIds.set(table.name, new Set(rows.map((row) => row.id)));
      }
      const existingNumbers = {
        rentals: new Map((await db.getAllAsync<{ id: string; rental_number: string }>('SELECT id, rental_number FROM rentals')).map((r) => [r.rental_number, r.id])),
        invoices: new Map((await db.getAllAsync<{ id: string; invoice_number: string }>('SELECT id, invoice_number FROM invoices')).map((r) => [r.invoice_number, r.id])),
        payments: new Map((await db.getAllAsync<{ id: string; receipt_number: string }>('SELECT id, receipt_number FROM payments')).map((r) => [r.receipt_number, r.id])),
        machines: new Map((await db.getAllAsync<{ id: string; machine_number: string }>('SELECT id, machine_number FROM machines')).map((r) => [r.machine_number, r.id])),
      };
      const idMap = new Map<BackupTableName, Map<string, string>>();
      const skipped = new Map<BackupTableName, Set<string>>();
      for (const table of BACKUP_TABLES) {
        idMap.set(table.name, new Map());
        skipped.set(table.name, new Set());
      }
      const hasFirm = (await countTable(db, 'firms')) > 0;

      const uniquePolicy: Partial<
        Record<BackupTableName, { field: string; numbers: Map<string, string>; label: string }>
      > = {
        rentals: { field: 'rental_number', numbers: existingNumbers.rentals, label: 'rental' },
        invoices: { field: 'invoice_number', numbers: existingNumbers.invoices, label: 'invoice' },
        payments: { field: 'receipt_number', numbers: existingNumbers.payments, label: 'payment receipt' },
        machines: { field: 'machine_number', numbers: existingNumbers.machines, label: 'machine' },
      };

      for (const table of BACKUP_TABLES) {
        const rows = backup.data[table.name] ?? [];
        let insertedForTable = 0;
        let skippedForTable = 0;

        for (const original of rows) {
          const oldId = String(original[table.pk]);
          const mapped = idMap.get(table.name)!;
          const skippedSet = skipped.get(table.name)!;

          if (table.name === 'firms' && hasFirm) {
            skippedSet.add(oldId);
            skippedForTable += 1;
            continue;
          }
          if (table.name === 'settings') {
            const exists = await db.getFirstAsync<{ key: string }>('SELECT key FROM settings WHERE key = ?', [
              oldId,
            ]);
            if (exists) {
              skippedForTable += 1;
              continue;
            }
            await insertBackupRow(db, table.name, original, columns.get(table.name)!);
            mapped.set(oldId, oldId);
            insertedForTable += 1;
            continue;
          }
          if (existingIds.get(table.name)!.has(oldId)) {
            skippedSet.add(oldId);
            mapped.set(oldId, oldId);
            skippedForTable += 1;
            continue;
          }

          const policy = uniquePolicy[table.name];
          if (policy) {
            const businessNumber = String(original[policy.field] ?? '');
            const conflict = policy.numbers.get(businessNumber);
            if (conflict) {
              skippedSet.add(oldId);
              mapped.set(oldId, conflict);
              skippedForTable += 1;
              continue;
            }
          }

          const dependentChecks: Partial<Record<BackupTableName, string[]>> = {
            rental_items: ['rental_id'],
            equipment_movements: ['rental_id'],
            returns: ['rental_id'],
            invoice_items: ['invoice_id'],
            payments: ['invoice_id'],
            machine_sessions: ['machine_id'],
            maintenance: ['machine_id'],
          };
          const fields = dependentChecks[table.name] ?? [];
          let blocked = false;
          for (const field of fields) {
            const refValue = original[field];
            if (typeof refValue !== 'string') continue;
            const refTable =
              field === 'rental_id'
                ? 'rentals'
                : field === 'invoice_id'
                  ? 'invoices'
                  : field === 'machine_id'
                    ? 'machines'
                    : null;
            if (refTable && skipped.get(refTable)!.has(refValue)) {
              blocked = true;
            }
          }
          if (table.name === 'financial_transactions') {
            const refType = original.reference_type;
            const refId = original.reference_id;
            if (refType === 'payment' && typeof refId === 'string' && skipped.get('payments')!.has(refId)) {
              blocked = true;
            }
            if (
              (refType === 'expense' || refType === 'expense_reversal') &&
              typeof refId === 'string' &&
              skipped.get('expenses')!.has(refId)
            ) {
              blocked = true;
            }
          }
          if (table.name === 'stock_transactions' && typeof original.reference_id === 'string') {
            const refType = original.reference_type;
            const refTable =
              refType === 'rental' || refType === 'rental_cancel'
                ? 'rentals'
                : refType === 'return'
                  ? 'returns'
                  : null;
            if (refTable && skipped.get(refTable)!.has(original.reference_id)) {
              blocked = true;
            }
          }
          if (blocked) {
            skippedSet.add(oldId);
            skippedForTable += 1;
            summary.warnings.push(`${table.name} record skipped because its parent record could not be merged.`);
            continue;
          }

          const newRow: Record<string, unknown> = { ...original, [table.pk]: uuid() };
          for (const [key, value] of Object.entries(original)) {
            if (key === table.pk) continue;
            if (typeof value === 'string' && key.endsWith('_id')) {
              const refTable = TABLE_BY_FK[key];
              if (refTable) {
                const mappedRef = idMap.get(refTable)?.get(value);
                if (mappedRef) newRow[key] = mappedRef;
              }
            }
          }
          if (table.name === 'financial_transactions' && typeof original.reference_id === 'string') {
            const refType = original.reference_type;
            const refTable =
              refType === 'payment'
                ? 'payments'
                : refType === 'expense' || refType === 'expense_reversal'
                  ? 'expenses'
                  : null;
            if (refTable) {
              const mappedRef = idMap.get(refTable)?.get(original.reference_id);
              if (mappedRef) newRow.reference_id = mappedRef;
            }
          }
          if (table.name === 'stock_transactions' && typeof original.reference_id === 'string') {
            const refType = original.reference_type;
            const refTable =
              refType === 'rental' || refType === 'rental_cancel'
                ? 'rentals'
                : refType === 'return'
                  ? 'returns'
                  : refType === 'item'
                    ? 'items'
                    : null;
            if (refTable) {
              const mappedRef = idMap.get(refTable)?.get(original.reference_id);
              if (mappedRef) newRow.reference_id = mappedRef;
            }
          }
          await insertBackupRow(db, table.name, newRow, columns.get(table.name)!);
          mapped.set(oldId, String(newRow[table.pk]));
          insertedForTable += 1;

          if (policy) {
            const number = String(original[policy.field] ?? '');
            policy.numbers.set(number, String(newRow[table.pk]));
          }
        }

        summary.tables[table.name] = insertedForTable;
        summary.inserted += insertedForTable;
        summary.skipped += skippedForTable;
        if (skippedForTable > 0) {
          summary.warnings.push(`${skippedForTable} ${table.name} record(s) skipped to avoid duplicates.`);
        }
      }
    });
  }

  await logAudit(mode === 'replace' ? 'import_replace' : 'import_merge', 'database', null, {
    inserted: summary.inserted,
    skipped: summary.skipped,
    safety_backup: safety.uri,
  });
  await setSetting('last_import_at', nowIso());
  onProgress?.('Import complete.');
  return summary;
}

const TABLE_BY_FK: Record<string, BackupTableName> = {
  category_id: 'categories',
  item_id: 'items',
  customer_id: 'customers',
  site_id: 'sites',
  rental_id: 'rentals',
  rental_item_id: 'rental_items',
  return_id: 'returns',
  invoice_id: 'invoices',
  machine_id: 'machines',
};

export async function getLastBackupInfo(): Promise<{ at: string | null; uri: string | null }> {
  const settings = await getSettings();
  const directory = new Directory(Paths.document, 'backups');
  let uri: string | null = null;
  if (directory.exists) {
    const files = directory.list().filter((entry) => entry instanceof File) as File[];
    files.sort((a, b) => (b.lastModified ?? 0) - (a.lastModified ?? 0));
    uri = files[0]?.uri ?? null;
  }
  return { at: settings.last_backup_at || null, uri };
}
