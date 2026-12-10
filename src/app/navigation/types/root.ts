import type { NavigatorScreenParams } from '@react-navigation/native';
import type { ROUTES } from 'app/navigation/constants/routes';
import type { MainTabStackParamsList } from './mainTab';
import type { OnboardingStackParamList } from './onboarding';

export type RootStackParamList = {
  [ROUTES.AUTH]: undefined;
  [ROUTES.MAIN]: NavigatorScreenParams<MainTabStackParamsList>;
  [ROUTES.ONBOARDING]: NavigatorScreenParams<OnboardingStackParamList>;
};

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
