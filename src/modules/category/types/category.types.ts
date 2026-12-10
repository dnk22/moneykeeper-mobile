import type { TRANSACTION_CATEGORY_TYPE } from '../constants/category.constants';

export type TTransactionsCategory = {
  id: string;
  categoryName: string;
  categoryType: TRANSACTION_CATEGORY_TYPE;
  parentId?: string | null;
  description?: string | null;
  isSystem?: boolean | 0 | 1 | null;
  icon?: string | null;
  useCount?: number | null;
  sortOrder?: number | null;
  lastUseAt?: number | Date | null;
  dictionaryKey: number;
  children?: TTransactionsCategory[];
  lendBorrow?: boolean;
};
