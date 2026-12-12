import type { SQLiteDatabase } from 'expo-sqlite';

import { INITIAL_SCHEMA } from '@/database/schema/initial';

export type Migration = {
  version: number;
  name: string;
  up: (db: SQLiteDatabase) => Promise<void>;
};

export const migrations: Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    up: async (db) => {
      await db.execAsync(INITIAL_SCHEMA);
    },
  },
];
