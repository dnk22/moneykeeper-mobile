import { TRANSACTION_CATEGORY_TYPE } from 'modules/category/constants';
import { ACCOUNT_CATEGORY_ID } from 'modules/account/constants';

export type dataLevelProps = {
  id?: string;
  categoryType?: TRANSACTION_CATEGORY_TYPE;
  accountName?: string;
  accountTypeId?: ACCOUNT_CATEGORY_ID;
  categoryName?: string;
  relatedPerson?: string;
  value: number;
  logo: any;
  data: any;
};

export type financialStatementProps = {
  isOwnedViewType: boolean;
  dataSummary: dataLevelProps[];
  dataDetail: string;
  pageView: number;
  total: number;
  refreshData: number;
};
