import { TRANSACTION_TYPE } from 'modules/transaction/constants';
import type { AccountScreenActions } from 'modules/account/types';
import { requestDeleteAccount } from '../workflows/delete-account.workflow';

export const accountScreenActions: AccountScreenActions = {
  onDeleteAccount: requestDeleteAccount,
  transferType: TRANSACTION_TYPE.TRANSFER,
  adjustmentType: TRANSACTION_TYPE.ADJUSTMENT,
};
