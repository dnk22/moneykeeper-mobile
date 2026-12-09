import type { TAccount } from '../../../types/account.types';
import { DEFAULT_ACCOUNT_TYPE } from '../../../constants/account.constants';
import { formatNumberGroups } from 'core/utils/math';

export const formatDataBeforeSubmit = (data: TAccount) => ({
  ...data,
  initialAmount: +String(data.initialAmount).replace(/,/g, '') || 0,
  creditCardReminderList: data.creditCardReminderList || '',
});

export const formatDataDetail = (data: TAccount) => ({
  ...data,
  initialAmount: formatNumberGroups(String(data.initialAmount)),
  accountTypeId: data.accountTypeId || DEFAULT_ACCOUNT_TYPE.id,
});
