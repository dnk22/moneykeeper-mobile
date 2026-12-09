import type { TAccount } from 'modules/account/types';
import type { TTransactions } from 'modules/transaction/types';
import { TBank } from 'modules/bank/types';
import { TTransactionsCategory } from 'modules/category/types';
import { TSettings } from 'modules/settings/types';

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
