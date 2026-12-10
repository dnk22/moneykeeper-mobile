import { index, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import { legacyNumber, recordMetadata, requiredLegacyNumber } from './record.schema';

export const balanceTable = sqliteTable(
  'balance',
  {
    ...recordMetadata(),
    remoteId: text(),
    _id: requiredLegacyNumber(),
    transactionId: text(),
    accountId: text(),
    openAmount: requiredLegacyNumber(),
    movementAmount: requiredLegacyNumber(),
    closingAmount: requiredLegacyNumber(),
    dateRecord: legacyNumber(),
  },
  (columns) => [
    index('balance__status').on(columns._status),
    index('balance_remoteId').on(columns.remoteId),
  ],
);

export type BalanceRow = typeof balanceTable.$inferSelect;
export type BalanceInsert = typeof balanceTable.$inferInsert;
