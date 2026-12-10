import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import { legacyNumber, recordMetadata, requiredLegacyNumber } from './record.schema';

export const transactionTable = sqliteTable(
  'finance_transaction',
  {
    ...recordMetadata(),
    remoteId: text(),
    amount: requiredLegacyNumber(),
    toAmount: requiredLegacyNumber(),
    transactionType: requiredLegacyNumber(),
    categoryId: text().notNull().default(''),
    descriptions: text(),
    recordAt: requiredLegacyNumber(),
    accountId: text(),
    location: text(),
    eventName: text(),
    fee: legacyNumber(),
    feeType: text(),
    excludeReport: integer({ mode: 'boolean' }),
    attachment: text(),
    giver: text(),
    payee: text(),
    closingAmount: requiredLegacyNumber(),
    relatedPerson: text(),
    toAccountId: text(),
    created_at: requiredLegacyNumber(),
    updated_at: requiredLegacyNumber(),
  },
  (columns) => [
    index('finance_transaction__status').on(columns._status),
    index('finance_transaction_remoteId').on(columns.remoteId),
  ],
);

export type TransactionRow = typeof transactionTable.$inferSelect;
export type TransactionInsert = typeof transactionTable.$inferInsert;
