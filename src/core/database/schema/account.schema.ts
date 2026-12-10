import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import { legacyNumber, recordMetadata, requiredLegacyNumber } from './record.schema';

export const accountTable = sqliteTable(
  'account',
  {
    ...recordMetadata(),
    remoteId: text(),
    accountName: text().notNull().default(''),
    accountLogo: text().notNull().default(''),
    initialAmount: requiredLegacyNumber(),
    accountTypeId: requiredLegacyNumber(),
    bankId: text(),
    currency: text(),
    descriptions: text(),
    isActive: integer({ mode: 'boolean' }).notNull().default(false),
    excludeReport: integer({ mode: 'boolean' }),
    sortOrder: legacyNumber(),
    termType: legacyNumber(),
    termMonth: legacyNumber(),
    interestRate: legacyNumber(),
    interestPaymentType: legacyNumber(),
    dueType: legacyNumber(),
    startDate: legacyNumber(),
    endDate: legacyNumber(),
    interestPaymentToAccount: text(),
    savingFromAccountId: text(),
    numberDayOfYear: legacyNumber(),
    isCCReminder: integer({ mode: 'boolean' }).notNull().default(false),
    creditCardReminderList: text().notNull().default(''),
    creditCardStatementDay: requiredLegacyNumber(),
    creditCardDayAfterStatement: requiredLegacyNumber(),
    created_at: requiredLegacyNumber(),
    updated_at: requiredLegacyNumber(),
  },
  (columns) => [
    index('account__status').on(columns._status),
    index('account_remoteId').on(columns.remoteId),
  ],
);

export type AccountRow = typeof accountTable.$inferSelect;
export type AccountInsert = typeof accountTable.$inferInsert;
