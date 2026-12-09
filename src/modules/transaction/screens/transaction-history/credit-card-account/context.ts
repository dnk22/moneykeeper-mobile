import type { AccountStatement } from 'modules/account/types';
import { createContext } from 'react';
import type { StatementViewProps } from '../../../types/transaction.types';

export const TransactionHistoryContext = createContext<{
  colors: any;
  currentStatement: StatementViewProps;
  statementInfo?: AccountStatement;
  accountId: string;
  refreshData: number;
  onRefreshData: () => void;
}>({});
