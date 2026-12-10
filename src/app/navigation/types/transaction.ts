import type { TRANSACTION_TYPE } from 'modules/transaction/constants';
import type { ROUTES } from 'app/navigation/constants/routes';
import type { SharedStackParamsList } from './shared';
import type { NavigationProp, RouteProp } from '@react-navigation/native';

/** transaction stack navigation */
export type TransactionParamList = {
  [ROUTES.ADD_TRANSACTION]: {
    transactionId?: string;
    categoryId?: string;
    accountId?: string;
    transactionType?: TRANSACTION_TYPE;
    amount?: number;
    relatedPerson?: string;
  };
} & SharedStackParamsList;

export type TransactionParamListProps<T extends keyof TransactionParamList> = {
  navigation: NavigationProp<TransactionParamList, keyof TransactionParamList>;
  route: RouteProp<TransactionParamList, T>;
};
