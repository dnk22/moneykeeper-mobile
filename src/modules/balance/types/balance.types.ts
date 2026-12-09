export type TBalance = {
  transactionId?: string;
  accountId: string;
  newAccountId?: string;
  openAmount?: number;
  movementAmount?: number;
  closingAmount?: number;
  dateRecord?: number | Date;
};
