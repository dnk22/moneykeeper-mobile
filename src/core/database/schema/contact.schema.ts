import { index, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import { recordMetadata } from './record.schema';

export const contactTable = sqliteTable(
  'contact',
  {
    ...recordMetadata(),
    contactName: text().notNull().default(''),
  },
  (columns) => [index('contact__status').on(columns._status)],
);

export type ContactRow = typeof contactTable.$inferSelect;
export type ContactInsert = typeof contactTable.$inferInsert;
