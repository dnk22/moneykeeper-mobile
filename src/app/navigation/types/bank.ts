import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ROUTES } from 'app/navigation/constants/routes';
import type { BANK_TYPE } from 'modules/bank/constants';

export type BankStackParamList = {
  [ROUTES.BANK_HOME_LIST]: {
    type: BANK_TYPE;
    returnScreen: string;
  };
};

export type BankStackNavigationProps = NativeStackScreenProps<
  BankStackParamList,
  keyof BankStackParamList
>['navigation'];

export type BankStackRouteProps<T extends keyof BankStackParamList> = NativeStackScreenProps<
  BankStackParamList,
  T
>['route'];
