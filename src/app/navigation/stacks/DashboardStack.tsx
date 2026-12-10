import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { DashboardParamList } from 'app/navigation/types';
import { useCustomTheme } from 'resources/theme';
import { ROUTES } from 'app/navigation/constants/routes';

// import route component
import Dashboard from 'modules/dashboard/screens/dashboard';
import Notification from 'modules/dashboard/screens/notifications';
import SharedScreens from './SharedStacks';

//set up routes
const TransactionStack = createNativeStackNavigator<DashboardParamList>();

function DashboardNavigation() {
  const { colors } = useCustomTheme();

  return (
    <TransactionStack.Navigator
      initialRouteName={ROUTES.DASHBOARD_HOME}
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.primary,
        },
        headerTintColor: 'white',
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <TransactionStack.Screen
        name={ROUTES.DASHBOARD_HOME}
        component={Dashboard}
        options={{ headerShown: false }}
      />
      <TransactionStack.Screen
        name={ROUTES.NOTIFICATION}
        component={Notification}
        options={{ title: 'Thông báo' }}
      />
      {/* Shared screens */}
      {SharedScreens({
        stack: TransactionStack,
      })}
    </TransactionStack.Navigator>
  );
}

export default DashboardNavigation;
