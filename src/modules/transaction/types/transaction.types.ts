import type { TRANSACTION_TYPE } from '../constants/transaction.constants';

// transactions
export type TTransactions = {
  id: string;
  amount: number | string;
  toAmount: number;
  transactionType: TRANSACTION_TYPE;
  closingAmount: number;
  categoryIcon?: any;
  categoryId: string;
  categoryName?: string;
  descriptions?: string | null;
  recordAt: number | Date;
  accountId: string | null;
  toAccountId: string | null;
  accountName?: string;
  location?: string | null;
  eventName?: string | null;
  payFor?: string;
  relatedPerson?: string | null;
  giver?: string | null;
  payee?: string | null;
  fee?: number | null;
  feeType?: string | null;
  excludeReport?: boolean | number | null;
  attachment?: any;
  userId?: string;
  createdAt?: any;
  updatedAt?: any;
};

// Raw SQL reads preserve the SQLite boolean representation and timestamp values.
export type TTransactionDetail = TTransactions & {
  amount: number;
  excludeReport: 0 | 1 | null;
  recordAt: number;
};

// History uses left joins: a missing balance/category/account remains null.
export type TTransactionListItem = {
  id: string;
  accountId: string | null;
  toAccountId: string | null;
  categoryId: string;
  transactionType: TRANSACTION_TYPE;
  descriptions: string | null;
  recordAt: number;
  _id: number | null;
  categoryIcon: string | null;
  categoryName: string | null;
  closingAmount: number | null;
  amount: number | null;
  accountName: string | null;
  toAccountName?: string | null;
};

export type GroupedTransactionProps<T = TTransactionListItem> = {
  date: string;
  data: T[];
};

export type StatementViewProps = {
  month?: Date;
  startDate?: Date;
  endDate?: Date;
};

// transaction
export type TTransactionType = {
  id: string;
  value: TRANSACTION_TYPE;
  name: string;
  icon: string;
  categoryType?: any;
};

export type GetTransactionByDateOptions = {
  date: string;
  accountId: string;
};

export type GetTransactionsListByMonthOptions = {
  accountId: string;
  startDate?: Date;
  endDate?: Date;
  getAll?: boolean | string | Date;
};
