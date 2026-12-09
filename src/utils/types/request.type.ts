import { TRANSACTION_CATEGORY_TYPE } from 'modules/category/constants';
import { TRANSACTION_TYPE } from 'utils/constants';

export type TGetDebtLoanDetailByPerson = {
  id: string;
  categoryType: TRANSACTION_CATEGORY_TYPE;
  categoryName: string;
  icon: string;
  descriptions: string;
  amount: number;
  recordAt: number;
  accountLogo: string;
  accountName: string;
};


// transaction
export type TTransactionType = {
  id: string;
  value: TRANSACTION_TYPE;
  name: string;
  icon: string;
  categoryType?: any;
};
