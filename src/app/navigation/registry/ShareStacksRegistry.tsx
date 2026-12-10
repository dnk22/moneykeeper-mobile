import type { SharedStackParamsList, SharedStackParamsListProps } from 'app/navigation/types';
import { ROUTES } from 'app/navigation/constants/routes';
import { ScreenRegistry } from './registry';
import { accountScreenActions } from 'app/navigation/account-screen-actions';

// Import screens
import AddAccount from 'modules/account/screens/add-account';
import TransactionHistoryNormal from 'modules/transaction/screens/transaction-history/normal-account';
import TransactionHistoryCreditCard from 'modules/transaction/screens/transaction-history/credit-card-account';
import AddTransactions from 'modules/transaction/screens/add-transaction';
import ExpenseIncome from 'modules/report/screens/expense-income';
import FinancialStatement from 'modules/report/screens/financial-statement';
import DebtLoanReport from 'modules/report/screens/debt-loan/summary';
import DebtLoanDetail from 'modules/report/screens/debt-loan/detail';
import BankNavigation from '../stacks/BankStack';
import TransactionCategoryNavigation from '../stacks/TransactionCategoryStack';

function AddAccountRoute() {
  return <AddAccount onDeleteAccount={accountScreenActions.onDeleteAccount} />;
}

function FinancialStatementRoute() {
  return <FinancialStatement accountActions={accountScreenActions} />;
}

export const sharedScreenRegistry = new ScreenRegistry<SharedStackParamsList>()
  .register(ROUTES.ADD_ACCOUNT, {
    component: AddAccountRoute,
    options: ({
      route,
    }: {
      route: SharedStackParamsListProps<typeof ROUTES.ADD_ACCOUNT>['route'];
    }) => ({
      title: (route.params as { accountId?: string })?.accountId
        ? 'Sửa tài khoản'
        : 'Thêm tài khoản',
    }),
  })
  .register(ROUTES.ACCOUNT_NORMAL_DETAIL, {
    component: TransactionHistoryNormal,
    options: ({
      route,
    }: {
      route: SharedStackParamsListProps<typeof ROUTES.ACCOUNT_NORMAL_DETAIL>['route'];
    }) => ({
      title: (route.params as { accountName?: string })?.accountName,
    }),
  })
  .register(ROUTES.ACCOUNT_CREDIT_CARD_DETAIL, {
    component: TransactionHistoryCreditCard,
    options: ({
      route,
    }: {
      route: SharedStackParamsListProps<typeof ROUTES.ACCOUNT_CREDIT_CARD_DETAIL>['route'];
    }) => ({
      title: (route.params as { accountName?: string })?.accountName,
    }),
  })
  .register(ROUTES.CREATE_TRANSACTION_FROM_ACCOUNT, {
    component: AddTransactions,
    options: {
      title: '',
    },
  })
  .register(ROUTES.EXPENSE_INCOME_DETAIL, {
    component: ExpenseIncome,
    options: ({
      route,
    }: {
      route: SharedStackParamsListProps<typeof ROUTES.EXPENSE_INCOME_DETAIL>['route'];
    }) => ({
      title: `Chi tiêu ${(route.params as { dateView: string })?.dateView.toLowerCase()}`,
    }),
  })
  .register(ROUTES.FINANCE_STATEMENT, {
    component: FinancialStatementRoute,
    options: {
      title: 'Báo cáo tài chính',
    },
  })
  .register(ROUTES.DEBT_LOAN_REPORT, {
    component: DebtLoanReport,
    options: {
      title: 'Báo cáo vay nợ',
    },
  })
  .register(ROUTES.DEBT_LOAN_REPORT_DETAIL, {
    component: DebtLoanDetail,
    options: ({
      route,
    }: {
      route: SharedStackParamsListProps<typeof ROUTES.DEBT_LOAN_REPORT_DETAIL>['route'];
    }) => ({
      title: (route.params as { personName: string }).personName,
    }),
  })
  //modal stack
  .register(ROUTES.BANK_NAVIGATION, {
    component: BankNavigation,
    options: () => ({
      headerShown: false,
      presentation: 'modal',
    }),
  })
  .register(ROUTES.TRANSACTION_CATEGORY, {
    component: TransactionCategoryNavigation,
    options: () => ({
      headerShown: false,
      presentation: 'modal',
    }),
  });
