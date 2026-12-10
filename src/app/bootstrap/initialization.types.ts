import type { TAccount } from 'modules/account/types';
import type { TTransactions } from 'modules/transaction/types';
import type { TBank } from 'modules/bank/types';
import type { TTransactionsCategory } from 'modules/category/types';
import type { TSettings } from 'modules/settings/types';

export interface InitializerOptions {
  dataSource: InitializerDataSource;
  assertActive: () => void;
}

export interface TInitializer {
  initialize(): Promise<void>;
}

export interface InitializerDataSource {
  getCategories(): Promise<TTransactionsCategory[]>;
  getBanks(): Promise<TBank[]>;
  getAppSettings(): Promise<TSettings>;
  getAccountData(): Promise<{ accounts: TAccount[]; transactions: TTransactions[] }>;
}
