import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { VIEW_EXPENSE_INCOME_REPORT_BY } from '../../constants/report.constants';
import { SCREEN_WIDTH } from 'ui/utils/dimensions';
import Summary from './components/Summary';
import SummaryNow from './components/SummaryNow';
import { ROUTES } from 'app/navigation/constants/routes';

const ExpenseIncomeReportStack = createMaterialTopTabNavigator<any>();

function ExpenseIncomeReport() {
  return (
    <ExpenseIncomeReportStack.Navigator
      screenOptions={{
        tabBarScrollEnabled: true,
        tabBarItemStyle: {
          width: SCREEN_WIDTH / 4,
        },
        lazy: true,
      }}
    >
      <ExpenseIncomeReportStack.Screen
        options={{ title: 'Hiện tại' }}
        name={ROUTES.EXPENSE_INCOME_REPORT_CURRENT}
      >
        {() => <SummaryNow />}
      </ExpenseIncomeReportStack.Screen>
      <ExpenseIncomeReportStack.Screen
        options={{ title: 'Tháng' }}
        name={ROUTES.EXPENSE_INCOME_REPORT_MONTH}
      >
        {() => <Summary type={VIEW_EXPENSE_INCOME_REPORT_BY.MONTH} />}
      </ExpenseIncomeReportStack.Screen>
      <ExpenseIncomeReportStack.Screen
        options={{ title: 'Quý' }}
        name={ROUTES.EXPENSE_INCOME_REPORT_QUART}
      >
        {() => <Summary type={VIEW_EXPENSE_INCOME_REPORT_BY.QUARTER} />}
      </ExpenseIncomeReportStack.Screen>
      <ExpenseIncomeReportStack.Screen
        options={{ title: 'Năm' }}
        name={ROUTES.EXPENSE_INCOME_REPORT_YEAR}
      >
        {() => <Summary type={VIEW_EXPENSE_INCOME_REPORT_BY.YEAR} />}
      </ExpenseIncomeReportStack.Screen>
      <ExpenseIncomeReportStack.Screen
        options={{ title: 'Tùy chỉnh' }}
        name={ROUTES.EXPENSE_INCOME_REPORT_FREE}
      >
        {() => <Summary type={VIEW_EXPENSE_INCOME_REPORT_BY.FREE} />}
      </ExpenseIncomeReportStack.Screen>
    </ExpenseIncomeReportStack.Navigator>
  );
}

export default ExpenseIncomeReport;
