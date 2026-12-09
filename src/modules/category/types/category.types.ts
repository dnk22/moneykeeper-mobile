import type { TRANSACTION_CATEGORY_TYPE } from '../constants/category.constants';

export type TTransactionsCategory = {
  id: string;
  categoryName: string;
  categoryType: TRANSACTION_CATEGORY_TYPE;
  parentId?: string | null;
  description: string;
  isSystem: boolean;
  icon: string;
  useCount: number;
  sortOrder: number;
  lastUseAt?: Date | null;
  dictionaryKey: number;
  children?: TTransactionsCategory[];
  lendBorrow?: boolean;
};
