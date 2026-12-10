import type { SharedStackParamsList } from './shared';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ROUTES } from 'app/navigation/constants/routes';

/** Onboarding stack navigation */
export type OnboardingStackParamList = SharedStackParamsList & {
  [ROUTES.ONBOARDING_TAB]: undefined;
};

export type OnboardingStackNavigationProps = NativeStackScreenProps<
  OnboardingStackParamList,
  keyof OnboardingStackParamList
>['navigation'];

export type OnboardingStackRouteProps<T extends keyof OnboardingStackParamList> =
  NativeStackScreenProps<OnboardingStackParamList, T>['route'];
