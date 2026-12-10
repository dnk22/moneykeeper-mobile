import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useCustomTheme } from 'resources/theme';
import type { SettingsParamList } from 'app/navigation/types';
import { ROUTES } from 'app/navigation/constants/routes';
import Settings from 'modules/settings/screens/settings';
import Appearance from 'modules/settings/screens/appearance';
import SharedScreens from './SharedStacks';

//set up routes
const SettingsStack = createNativeStackNavigator<SettingsParamList>();

function SettingsNavigation() {
  const { colors } = useCustomTheme();

  return (
    <SettingsStack.Navigator
      initialRouteName={ROUTES.HOME_SETTINGS}
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.primary,
        },
        headerTintColor: 'white',
      }}
    >
      <SettingsStack.Screen
        name={ROUTES.HOME_SETTINGS}
        component={Settings}
        options={{
          title: 'Cài đặt',
          headerShown: false,
        }}
      />

      <SettingsStack.Screen
        name={ROUTES.APPEARANCE}
        component={Appearance}
        options={{
          title: 'Giao diện',
        }}
      />
      {SharedScreens({ stack: SettingsStack })}
    </SettingsStack.Navigator>
  );
}

export default SettingsNavigation;
