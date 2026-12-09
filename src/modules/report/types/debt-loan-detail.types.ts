import type { TRANSACTION_CATEGORY_TYPE } from 'modules/category/constants';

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
