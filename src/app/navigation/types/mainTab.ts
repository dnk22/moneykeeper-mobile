import type { NavigatorScreenParams } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { ROUTES } from 'app/navigation/constants/routes';
import type { AccountStackParamList } from './account';
import type { TransactionParamList } from './transaction';

export type MainTabStackParamsList = {
  [ROUTES.DASHBOARD]: undefined;
  [ROUTES.ACCOUNT]: NavigatorScreenParams<AccountStackParamList>;
  [ROUTES.TRANSACTIONS]: NavigatorScreenParams<TransactionParamList>;
  [ROUTES.REPORT]: undefined;
  [ROUTES.SETTINGS]: undefined;
};
export type BottomTabStackListProps<T extends keyof MainTabStackParamsList> = BottomTabScreenProps<
  MainTabStackParamsList,
  T
>;
