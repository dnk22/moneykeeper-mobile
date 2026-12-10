import type { ROUTES } from 'app/navigation/constants/routes';
import type { SharedStackParamsList } from 'app/navigation/types/shared';

type TransactionRouteParams = NonNullable<SharedStackParamsList[typeof ROUTES.CREATE_TRANSACTION_FROM_ACCOUNT]>;
type TransactionKind = NonNullable<TransactionRouteParams['transactionType']>;

export type AccountScreenActions = {
  onDeleteAccount: (accountId: string) => Promise<void>;
  transferType: TransactionKind;
  adjustmentType: TransactionKind;
};
