import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import { legacyNumber, recordMetadata, requiredLegacyNumber } from './record.schema';

export const categoryTable = sqliteTable(
  'transaction_category',
  {
    ...recordMetadata(),
    remoteId: text(),
    categoryName: text().notNull().default(''),
    categoryType: requiredLegacyNumber(),
    dictionaryKey: requiredLegacyNumber(),
    parentId: text(),
    description: text(),
    icon: text(),
    isSystem: integer({ mode: 'boolean' }),
    useCount: legacyNumber(),
    sortOrder: legacyNumber(),
    lastUseAt: legacyNumber(),
  },
  (columns) => [
    index('transaction_category__status').on(columns._status),
    index('transaction_category_remoteId').on(columns.remoteId),
  ],
);

export type CategoryRow = typeof categoryTable.$inferSelect;
export type CategoryInsert = typeof categoryTable.$inferInsert;
