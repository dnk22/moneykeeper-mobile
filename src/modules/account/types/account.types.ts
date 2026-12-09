// account
export type TAccount = {
  id: string;
  accountName: string;
  initialAmount: any;
  accountTypeId: number;
  bankId?: string;
  currency?: string;
  descriptions?: string;
  isActive: boolean;
  excludeReport?: boolean;
  userId: string;
  accountLogo: string;
  sortOrder: number;
  termType?: number;
  termMonth?: number;
  interestRate?: number;
  interestPaymentType?: number;
  dueType?: number;
  startDate?: Date;
  endDate?: Date;
  interestPaymentToAccount?: string;
  savingFromAccountId?: string;
  numberDayOfYear?: number;
  closingAmount?: number;

  // credit card
  isCCReminder: boolean;
  creditCardReminderList?: string;
  creditCardStatementDay: number;
  creditCardDayAfterStatement: number;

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
