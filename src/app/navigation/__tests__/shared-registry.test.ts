import { ROUTES } from '../constants/routes';
import { sharedScreenRegistry } from '../registry/ShareStacksRegistry';

jest.mock('app/navigation/account-screen-actions', () => ({ accountScreenActions: {} }));
jest.mock('modules/account/screens/add-account', () => ({ __esModule: true, default: () => null }));
jest.mock('modules/transaction/screens/transaction-history/normal-account', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('modules/transaction/screens/transaction-history/credit-card-account', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('modules/transaction/screens/add-transaction', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('modules/report/screens/expense-income', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('modules/report/screens/financial-statement', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('modules/report/screens/debt-loan/summary', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('modules/report/screens/debt-loan/detail', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('app/navigation/stacks/BankStack', () => ({ __esModule: true, default: () => null }));
jest.mock('app/navigation/stacks/TransactionCategoryStack', () => ({
  __esModule: true,
  default: () => null,
}));

it('preserves the registration order and the report screen options', () => {
  expect(sharedScreenRegistry.getRegisteredScreenNames()).toEqual([
    ROUTES.ADD_ACCOUNT,
    ROUTES.ACCOUNT_NORMAL_DETAIL,
    ROUTES.ACCOUNT_CREDIT_CARD_DETAIL,
    ROUTES.CREATE_TRANSACTION_FROM_ACCOUNT,
    ROUTES.EXPENSE_INCOME_DETAIL,
    ROUTES.FINANCE_STATEMENT,
    ROUTES.DEBT_LOAN_REPORT,
    ROUTES.DEBT_LOAN_REPORT_DETAIL,
    ROUTES.BANK_NAVIGATION,
    ROUTES.TRANSACTION_CATEGORY,
  ]);
  expect(sharedScreenRegistry.getScreenConfig(ROUTES.FINANCE_STATEMENT)?.options).toEqual({
    title: 'Báo cáo tài chính',
  });
});
