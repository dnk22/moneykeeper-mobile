import { banksLocalQuery } from '../repositories/local/bank.repository';
import { TBank } from '../types/bank.types';
import type { ApiResponse } from 'core/http/types';
import { showToast } from 'ui/utils/toast';
import { TSearchBankParams } from '../types/bank-request.types';

export async function fetchBankList(
  payload: TSearchBankParams = {},
): Promise<ApiResponse<TBank[]>> {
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
