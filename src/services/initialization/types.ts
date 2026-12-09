import { TAccount, TBank, TTransactions, TTransactionsCategory } from 'database/types';
import { TSettings } from 'features/Settings/store/settings.types';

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
