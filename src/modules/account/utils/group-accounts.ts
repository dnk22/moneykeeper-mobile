import type { TAccount } from '../types';
import { getAccountTypeById } from '../constants/account.constants';
import { sortDataByKey } from 'core/utils/algorithm';

export const groupAccountDataByKey = (data: TAccount[], sortKey?: 'accountName' | 'sortOrder') => {
  if (!Array.isArray(data) || !data.length) return [];

  type GroupHeader = Partial<TAccount> & { title: string; accountTypeId: number };
  type GroupItem = TAccount | GroupHeader;
  const groupedData: {
    [key: string]: GroupItem[];
  } = {};

  data.forEach((item: TAccount) => {
    if (!groupedData[item.accountTypeId]) {
      const accountType = getAccountTypeById(item.accountTypeId);
      groupedData[item.accountTypeId] = [
        {
          id: `header-${item.accountTypeId}`,
          title: accountType.name,
          accountTypeId: item.accountTypeId,
        },
      ];
    }
    groupedData[item.accountTypeId].push(item);
  });

  // Sort data within each group by categoryName or sortOrder
  if (sortKey) {
    Object.keys(groupedData).forEach((key) => {
      const group = groupedData[key];
      const [first, ...rest] = group;
      if (rest && rest.length > 1) {
        groupedData[key] = [first, ...rest.sort(sortDataByKey(sortKey))];
      }
    });
  }

  return Object.values(groupedData).flat();
};
