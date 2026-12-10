import { index, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import { recordMetadata, requiredLegacyNumber } from './record.schema';

export const syncQueueTable = sqliteTable(
  'sync_queue',
  {
    ...recordMetadata(),
    recordId: text().notNull().default(''),
    tableName: text().notNull().default(''),
    payload: text().notNull().default(''),
    action: requiredLegacyNumber(),
    created_at: requiredLegacyNumber(),
    updated_at: requiredLegacyNumber(),
  },
  (columns) => [index('sync_queue__status').on(columns._status)],
);

export type SyncQueueRow = typeof syncQueueTable.$inferSelect;
export type SyncQueueInsert = typeof syncQueueTable.$inferInsert;
