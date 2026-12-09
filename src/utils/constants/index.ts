export const CREATE_MODE = 'create';

export const BASE_URL = '';

export const TRANSACTION_LEND_BORROW_NAME = {
  LEND: 'Cho vay',
  BORROW: 'Đi vay',
  COLLECT_DEBTS: 'Thu nợ',
  REPAYMENT: 'Trả nợ',
};

export enum TRANSACTION_TYPE {
  EXPENSE,
  INCOME,
  TRANSFER,
  ADJUSTMENT,
}

export enum TRANSACTION_CATEGORY_TYPE {
  EXPENSE,
  INCOME,
}

export const MAP_LEND_BORROW: any = {
  ['COLLECT_DEBTS']: TRANSACTION_TYPE.INCOME,
  ['REPAYMENT']: TRANSACTION_TYPE.EXPENSE,
};

export enum VIEW_EXPENSE_INCOME_REPORT_BY {
  MONTH,
  QUARTER,
  YEAR,
  FREE,
}
