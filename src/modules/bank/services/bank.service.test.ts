import { showToast } from 'ui/utils/toast';
import { banksLocalQuery } from '../repositories/local/bank.repository';
import { fetchBankList } from './bank.service';

jest.mock('ui/utils/toast', () => ({ showToast: jest.fn() }));
jest.mock('../repositories/local/bank.repository', () => ({
  banksLocalQuery: { getAllBanks: jest.fn() },
}));

it('preserves the bank list response from the local repository', async () => {
  const payload = { text: 'fixture' };
  const banks = [
    {
      id: 'fixture-bank',
      bankCode: 'fixture',
      bankName: 'Fixture Bank',
      icon: '',
      isSystem: false,
    },
  ];
  jest.mocked(banksLocalQuery.getAllBanks).mockResolvedValueOnce(banks);

  await expect(fetchBankList(payload)).resolves.toEqual({ status: 200, data: banks });
  expect(banksLocalQuery.getAllBanks).toHaveBeenCalledWith(payload);
  expect(showToast).not.toHaveBeenCalled();
});

it('preserves the existing empty response and toast on a local read failure', async () => {
  jest
    .mocked(banksLocalQuery.getAllBanks)
    .mockRejectedValueOnce(new Error('Synthetic local error'));

  await expect(fetchBankList()).resolves.toEqual({ status: 200, data: [] });
  expect(banksLocalQuery.getAllBanks).toHaveBeenLastCalledWith({});
  expect(showToast).toHaveBeenCalledWith({ type: 'error', text2: 'Có lỗi xảy ra' });
});
