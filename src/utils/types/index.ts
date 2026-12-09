import { TTransactions } from 'database/types';
import { TRANSACTION_CATEGORY_TYPE } from 'modules/category/constants';

export type GroupedTransactionProps = {
  date: string;
  data: TTransactions[];
};

export type StatementViewProps = {
  month?: Date;
  startDate?: Date;
  endDate?: Date;
};

export type DebtLoanTypes = {
  id: string;
  relatedPerson: string;
  categoryType: TRANSACTION_CATEGORY_TYPE;
  categoryName: string;
  categoryId: string;
  value: number;
};
