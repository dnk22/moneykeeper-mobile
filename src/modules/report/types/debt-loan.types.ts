import type { TRANSACTION_CATEGORY_TYPE } from 'modules/category/constants';

export type DebtLoanTypes = {
  id: string;
  relatedPerson: string;
  categoryType: TRANSACTION_CATEGORY_TYPE;
  categoryName: string;
  categoryId: string;
  value: number;
};
