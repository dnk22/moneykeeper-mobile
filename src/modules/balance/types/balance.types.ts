export type TBalance = {
  transactionId?: string;
  accountId: string | null;
  newAccountId?: string | null;
  openAmount?: number | string;
  movementAmount?: number;
  closingAmount?: number | string;
  dateRecord?: number | Date;
};
