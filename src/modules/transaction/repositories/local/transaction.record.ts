import {
  columnBoolean,
  columnDate,
  columnNumber,
  columnText,
  updatedSyncMetadata,
} from 'core/database/shared/database-compatibility';
import type { transactionTable } from 'core/database/schema/database.schema';
import type { TTransactions } from '../../types/transaction.types';

export type TransactionRow = typeof transactionTable.$inferSelect;
type TransactionPatch = Partial<Omit<TransactionRow, 'id' | '_status' | '_changed' | 'created_at'>>;

export function transactionValues(data: Partial<TTransactions>): TransactionPatch {
  return {
    ...('amount' in data && { amount: columnNumber(data.amount) ?? 0 }),
    ...('toAmount' in data && { toAmount: columnNumber(data.toAmount) ?? 0 }),
    ...('transactionType' in data && { transactionType: columnNumber(data.transactionType) ?? 0 }),
    ...('categoryId' in data && { categoryId: columnText(data.categoryId) ?? '' }),
    ...('descriptions' in data && { descriptions: columnText(data.descriptions, true) }),
    ...('recordAt' in data && { recordAt: columnDate(data.recordAt) ?? 0 }),
    ...('accountId' in data && { accountId: columnText(data.accountId) }),
    ...('location' in data && { location: columnText(data.location) }),
    ...('eventName' in data && { eventName: columnText(data.eventName, true) }),
    ...('fee' in data && { fee: columnNumber(data.fee) }),
    ...('feeType' in data && { feeType: columnText(data.feeType) }),
    ...('excludeReport' in data && { excludeReport: columnBoolean(data.excludeReport) }),
    ...('attachment' in data && { attachment: columnText(data.attachment) }),
    ...('giver' in data && { giver: columnText(data.giver) }),
    ...('payee' in data && { payee: columnText(data.payee) }),
    ...('closingAmount' in data && { closingAmount: columnNumber(data.closingAmount) ?? 0 }),
    ...('relatedPerson' in data && { relatedPerson: columnText(data.relatedPerson) }),
    ...('toAccountId' in data && { toAccountId: columnText(data.toAccountId) }),
  };
}

export function createTransactionValues(
  id: string,
  data: Partial<TTransactions>,
  now = Date.now(),
) {
  return { id, ...transactionValues(data), created_at: now, updated_at: now };
}

export function updateTransactionValues(
  row: TransactionRow,
  data: Partial<TTransactions>,
  now = Date.now(),
) {
  const values = { updated_at: now, ...transactionValues(data) };
  return {
    ...values,
    ...updatedSyncMetadata(row, row, values, ['updated_at', ...Object.keys(data)]),
  };
}
