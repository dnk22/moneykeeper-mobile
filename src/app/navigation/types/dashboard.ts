import type { SharedStackParamsList } from './shared';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ROUTES } from 'app/navigation/constants/routes';

export type DashboardParamList = SharedStackParamsList & {
  [ROUTES.DASHBOARD_HOME]: undefined;
  [ROUTES.NOTIFICATION]: undefined;
};

export type DashboardStackParamListProps<T extends keyof DashboardParamList> =
  NativeStackScreenProps<DashboardParamList, T>;
