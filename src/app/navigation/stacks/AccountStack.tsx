import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { AccountStackParamList } from 'app/navigation/types';
import { ROUTES } from 'app/navigation/constants/routes';
import { accountScreenActions } from 'app/navigation/account-screen-actions';

// header custom icon
import SharedScreens from './SharedStacks';
import AccountDashboard from 'modules/account/screens/account-dashboard';

//set up routes
const AccountStack = createNativeStackNavigator<AccountStackParamList>();

function AccountDashboardRoute() {
  return <AccountDashboard actions={accountScreenActions} />;
}

function AccountNavigation() {
  return (
    <AccountStack.Navigator
      initialRouteName={ROUTES.ACCOUNT_TAB}
      screenOptions={{
        headerShadowVisible: false,
      }}
    >
      <AccountStack.Screen
        name={ROUTES.ACCOUNT_TAB}
        options={{ title: 'Tài khoản' }}
        component={AccountDashboardRoute}
      />
      {SharedScreens({ stack: AccountStack })}
    </AccountStack.Navigator>
  );
}

export default AccountNavigation;
