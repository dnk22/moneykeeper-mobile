import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ROUTES } from 'app/navigation/constants/routes';
import type { OnboardingStackParamList } from 'app/navigation/types/onboarding';
import { OnboardingScreen } from 'modules/onboarding/screens';

//set up routes
const AccountStack = createNativeStackNavigator<OnboardingStackParamList>();

function OnboardingNavigator() {
  return (
    <AccountStack.Navigator
      initialRouteName={ROUTES.ONBOARDING_TAB}
      screenOptions={{
        headerShown: false,
        animation: 'fade_from_bottom',
        gestureEnabled: true,
        gestureDirection: 'vertical',
        presentation: 'modal',
      }}
    >
      <AccountStack.Screen name={ROUTES.ONBOARDING_TAB} component={OnboardingScreen} />
    </AccountStack.Navigator>
  );
}

export default OnboardingNavigator;
