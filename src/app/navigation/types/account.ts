import type { NavigationProp, RouteProp } from '@react-navigation/native';
import type { SharedStackParamsList } from './shared';
import type { ROUTES } from 'app/navigation/constants/routes';
import type { ACCOUNT_CATEGORY_ID } from 'modules/account/constants';

/** account stack navigation */
export type AccountStackParamList = {
  [ROUTES.ACCOUNT_TAB]?: {
    focusTab?: keyof typeof ACCOUNT_CATEGORY_ID;
  };
} & SharedStackParamsList;

export type AccountParamListProps<
  T extends keyof AccountStackParamList = keyof AccountStackParamList,
> = {
  navigation: NavigationProp<AccountStackParamList, keyof AccountStackParamList>;
  route: RouteProp<AccountStackParamList, T>;
};
