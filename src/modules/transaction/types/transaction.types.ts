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
  descriptions?: string;
  recordAt: number | Date;
  accountId: string;
  toAccountId: string;
  accountName?: string;
  location?: string;
  eventName?: string;
  payFor?: string;
  relatedPerson?: string;
  giver?: string;
  payee?: string;
  fee?: number;
  feeType?: string;
  excludeReport?: number;
  attachment?: any;
  userId?: string;
  createdAt?: any;
  updatedAt?: any;
};

export type GroupedTransactionProps = {
  date: string;
  data: TTransactions[];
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
  startDate: Date;
  endDate: Date;
  getAll?: boolean | string;
};
