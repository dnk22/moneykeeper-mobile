import type { TRANSACTION_CATEGORY_TYPE } from 'modules/category/constants';
import type { TRANSACTION_TYPE } from 'modules/transaction/constants';
import type { ROUTES } from 'app/navigation/constants/routes';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { NavigatorScreenParams } from '@react-navigation/native';
import type { TransactionCategoryParams } from './transactionCategory';

export type SharedStackParamsList = {
  [ROUTES.ADD_ACCOUNT]: {
    accountId?: string;
    bankId?: string;
    toAccountId?: string;
    accountTypeId?: number;
    accountName?: string;
  };
  [ROUTES.ACCOUNT_NORMAL_DETAIL]: { accountId: string; accountName: string };
  [ROUTES.ACCOUNT_CREDIT_CARD_DETAIL]: {
    accountId: string;
    accountName: string;
    initialAmount: number;
  };
  [ROUTES.TRANSACTION_CATEGORY]: NavigatorScreenParams<TransactionCategoryParams>;
  [ROUTES.FINANCE_STATEMENT]: undefined;
  [ROUTES.EXPENSE_INCOME_DETAIL]: {
    dateView: string;
  };
  [ROUTES.CREATE_TRANSACTION_FROM_ACCOUNT]: {
    transactionId?: string;
    categoryId?: string;
    accountId?: string;
    transactionType?: TRANSACTION_TYPE;
    amount?: number;
    relatedPerson?: string;
  };
  [ROUTES.DEBT_LOAN_REPORT]: undefined;
  [ROUTES.DEBT_LOAN_REPORT_DETAIL]: { personName: string; type: TRANSACTION_CATEGORY_TYPE };
};

export type SharedStackParamsListProps<T extends keyof SharedStackParamsList> = {
  navigation: NativeStackScreenProps<SharedStackParamsList, T>['navigation'];
  route: NativeStackScreenProps<SharedStackParamsList, T>['route'];
};
