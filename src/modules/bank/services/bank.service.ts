import { banksLocalQuery } from '../repositories/local/bank.repository';
import type { TBank } from '../types/bank.types';
import { showToast } from 'ui/utils/toast';
import type { TSearchBankParams } from '../types/bank-request.types';

type BankListResult = {
  status: number;
  data: TBank[];
  message?: string;
};

export async function fetchBankList(payload: TSearchBankParams = {}): Promise<BankListResult> {
  try {
    return {
      status: 200,
      data: await banksLocalQuery.getAllBanks(payload),
    };
  } catch (error) {
    showToast({
      type: 'error',
      text2: 'Có lỗi xảy ra',
    });
    return {
      status: 200,
      data: [],
    };
  }
}
