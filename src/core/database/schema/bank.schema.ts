import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import { recordMetadata } from './record.schema';

export const bankTable = sqliteTable(
  'bank',
  {
    ...recordMetadata(),
    remoteId: text(),
    bankCode: text().notNull().default(''),
    bankName: text().notNull().default(''),
    shortName: text().notNull().default(''),
    icon: text().notNull().default(''),
    isSystem: integer({ mode: 'boolean' }).notNull().default(false),
    type: text().notNull().default(''),
  },
  (columns) => [
    index('bank__status').on(columns._status),
    index('bank_remoteId').on(columns.remoteId),
  ],
);

export type BankRow = typeof bankTable.$inferSelect;
export type BankInsert = typeof bankTable.$inferInsert;
