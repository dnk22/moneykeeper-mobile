import type { AccountStatement } from 'features/account/store/account.store';
import { createContext } from 'react';
import { StatementViewProps } from 'utils/types';

export const TransactionHistoryContext = createContext<{
  colors: any;
  currentStatement: StatementViewProps;
  statementInfo?: AccountStatement;
  accountId: string;
  refreshData: number;
  onRefreshData: () => void;
}>({});
