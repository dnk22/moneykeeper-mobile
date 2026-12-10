import {
  columnBoolean,
  columnDate,
  columnNumber,
  columnText,
  updatedSyncMetadata,
} from 'core/database/shared/database-compatibility';
import type { accountTable } from 'core/database/schema/database.schema';
import type { TAccount } from '../../types/account.types';

export type AccountRow = typeof accountTable.$inferSelect;
type AccountPatch = Partial<Omit<AccountRow, 'id' | '_status' | '_changed' | 'created_at'>>;

export function accountValues(data: Partial<TAccount>): AccountPatch {
  return {
    ...('remoteId' in data && { remoteId: columnText(data.remoteId, true) }),
    ...('accountName' in data && { accountName: columnText(data.accountName, true) ?? '' }),
    ...('accountLogo' in data && { accountLogo: columnText(data.accountLogo, true) ?? '' }),
    ...('initialAmount' in data && { initialAmount: columnNumber(data.initialAmount) ?? 0 }),
    ...('accountTypeId' in data && { accountTypeId: columnNumber(data.accountTypeId) ?? 0 }),
    ...('bankId' in data && { bankId: columnText(data.bankId) }),
    ...('currency' in data && { currency: columnText(data.currency) }),
    ...('descriptions' in data && { descriptions: columnText(data.descriptions, true) }),
    ...('isActive' in data && { isActive: columnBoolean(data.isActive) ?? false }),
    ...('excludeReport' in data && { excludeReport: columnBoolean(data.excludeReport) }),
    ...('sortOrder' in data && { sortOrder: columnNumber(data.sortOrder) }),
    ...('termType' in data && { termType: columnNumber(data.termType) }),
    ...('termMonth' in data && { termMonth: columnNumber(data.termMonth) }),
    ...('interestRate' in data && { interestRate: columnNumber(data.interestRate) }),
    ...('interestPaymentType' in data && {
      interestPaymentType: columnNumber(data.interestPaymentType),
    }),
    ...('dueType' in data && { dueType: columnNumber(data.dueType) }),
    ...('startDate' in data && { startDate: columnDate(data.startDate) }),
    ...('endDate' in data && { endDate: columnDate(data.endDate) }),
    ...('interestPaymentToAccount' in data && {
      interestPaymentToAccount: columnText(data.interestPaymentToAccount),
    }),
    ...('savingFromAccountId' in data && {
      savingFromAccountId: columnText(data.savingFromAccountId),
    }),
    ...('numberDayOfYear' in data && { numberDayOfYear: columnNumber(data.numberDayOfYear) }),
    ...('isCCReminder' in data && { isCCReminder: columnBoolean(data.isCCReminder) ?? false }),
    ...('creditCardReminderList' in data && {
      creditCardReminderList: columnText(data.creditCardReminderList) ?? '',
    }),
    ...('creditCardStatementDay' in data && {
      creditCardStatementDay: columnNumber(data.creditCardStatementDay) ?? 0,
    }),
    ...('creditCardDayAfterStatement' in data && {
      creditCardDayAfterStatement: columnNumber(data.creditCardDayAfterStatement) ?? 0,
    }),
  };
}

export function createAccountValues(id: string, data: Partial<TAccount>, now = Date.now()) {
  return { id, ...accountValues(data), created_at: now, updated_at: now };
}

export function updateAccountValues(row: AccountRow, data: Partial<TAccount>, now = Date.now()) {
  const values = { updated_at: now, ...accountValues(data) };
  return {
    ...values,
    ...updatedSyncMetadata(row, row, values, ['updated_at', ...Object.keys(data)]),
  };
}
