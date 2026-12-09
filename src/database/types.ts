import { TRANSACTION_TYPE } from 'utils/constants';
import { ACCOUNT_CATEGORY_ID } from 'utils/constants/account';

// user
export type TUsers = {
  id: string;
  user_name: string;
  full_name: string;
  email: string;
  password: string;
  is_premium: boolean;
  created_at: Date;
};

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

// account type
export type TAccountType = {
  id: ACCOUNT_CATEGORY_ID;
  name: string;
  icon: string;
};



export type TBalance = {
  transactionId?: string;
  accountId: string;
  newAccountId?: string;
  openAmount?: number;
  movementAmount?: number;
  closingAmount?: number;
  dateRecord?: number | Date;
};
