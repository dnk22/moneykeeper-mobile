// account
export type TAccount = {
  id: string;
  remoteId?: string | null;
  accountName: string;
  initialAmount?: number | string;
  accountTypeId: number;
  bankId?: string | null;
  currency?: string | null;
  descriptions?: string | null;
  isActive: boolean | 0 | 1;
  excludeReport?: boolean | 0 | 1 | null;
  userId?: string;
  accountLogo: string;
  sortOrder: number | null;
  termType?: number | null;
  termMonth?: number | null;
  interestRate?: number | null;
  interestPaymentType?: number | null;
  dueType?: number | null;
  startDate?: Date | number | null;
  endDate?: Date | number | null;
  interestPaymentToAccount?: string | null;
  savingFromAccountId?: string | null;
  numberDayOfYear?: number | null;
  closingAmount?: number | null;

  // credit card
  isCCReminder?: boolean | 0 | 1;
  creditCardReminderList?: string;
  creditCardStatementDay?: number;
  creditCardDayAfterStatement?: number;

  createdAt?: Date;
  updatedAt?: Date;
};

export type { TAccountType } from '../constants/account.constants';

export type TGetAllAccountsOptions = {
  isInActive?: boolean;
  text?: string;
  excludeId?: string;
};

export type AccountStatement = { statementDate: number; paymentDate: number };
export type AccountStatementMap = Record<string, AccountStatement>;
