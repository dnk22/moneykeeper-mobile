import { createNativeStackNavigator } from '@react-navigation/native-stack';
import ExpenseIncomeReport from 'modules/report/screens/expense-income';
import HomeReport from 'modules/report/screens/report-dashboard';
import { useCustomTheme } from 'resources/theme';
import { ROUTES } from 'app/navigation/constants/routes';
import type { ReportParamList } from 'app/navigation/types';
import SharedScreens from './SharedStacks';

//set up routes
const ReportStack = createNativeStackNavigator<ReportParamList>();

function ReportNavigation() {
  const { colors } = useCustomTheme();

  return (
    <ReportStack.Navigator
      initialRouteName={ROUTES.HOME_REPORT}
      screenOptions={{
        headerStyle: {
          backgroundColor: colors.primary,
        },
        headerTintColor: 'white',
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <ReportStack.Screen
        name={ROUTES.HOME_REPORT}
        component={HomeReport}
        options={{
          title: 'Phân tích và báo cáo',
        }}
      />

      <ReportStack.Screen
        name={ROUTES.EXPENSE_INCOME_REPORT}
        component={ExpenseIncomeReport}
        options={{
          title: 'Thu & Chi',
        }}
      />
      {SharedScreens({ stack: ReportStack })}
    </ReportStack.Navigator>
  );
}

export default ReportNavigation;
