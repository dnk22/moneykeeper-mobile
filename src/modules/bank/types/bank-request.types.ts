import type { BANK_TYPE } from '../constants/bank.constants';

export type TSearchBankParams = {
  type?: BANK_TYPE;
  text?: string;
};
