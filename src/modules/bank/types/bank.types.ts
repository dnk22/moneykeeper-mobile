export type TBank = {
  id: string;
  bankCode: string;
  bankName: string;
  shortName?: string;
  icon: string;
  isSystem: boolean | 0 | 1;
  isWallet?: boolean;
  type?: string;
};
