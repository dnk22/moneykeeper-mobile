export type WidgetOrderListProps = {
  label: string;
  key: string;
  isActive: boolean;
};

export const WIDGET_IMPORT_LIST = {
  expenseAndIncome: require('./Widgets/ExpenseAndIncome'),
  wallets: require('./Widgets/Wallets'),
  history: require('./Widgets/RecentTransactions'),
};
