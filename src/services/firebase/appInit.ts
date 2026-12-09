import { readSessionData } from '../../core/firebase/read-session-data';
import { TAccount, TBank, TTransactions, TTransactionsCategory } from 'database/types';
import { InitializerDataSource } from 'services/initialization/types';
import { databaseService } from './services/database';
import { FB_PATH } from '../../core/firebase/config';
import { TSettings } from 'features/Settings/store/settings.types';
import defaultSettings from 'features/Settings/store/settings.defaults';

export class FirebaseDataSource implements InitializerDataSource {
  constructor(private readonly assertActive: () => void) {}

  async getCategories(): Promise<TTransactionsCategory[]> {
    this.assertActive();
    const snapshot = await readSessionData(
      databaseService.getDefaultPath<TTransactionsCategory[]>(FB_PATH.DEFAULT_DATA_CATEGORIES),
    );
    return snapshot.data ?? [];
  }

  async getBanks(): Promise<TBank[]> {
    this.assertActive();
    const bankDefault = await readSessionData(databaseService.getDefaultPath<TBank[]>(FB_PATH.DEFAULT_DATA_BANKS));
    this.assertActive();
    const banksOfUser = await readSessionData(databaseService.get<TBank[]>(FB_PATH.BANKS));
    return [...(banksOfUser?.data || []), ...(bankDefault?.data || [])] as TBank[];
  }

  async getAppSettings(): Promise<TSettings> {
    this.assertActive();
    const snapshot = await readSessionData(databaseService.get<TSettings>(FB_PATH.SETTINGS));
    return snapshot.data ?? (defaultSettings as TSettings);
  }

  async getAccountData(): Promise<{ accounts: TAccount[]; transactions: TTransactions[] }> {
    this.assertActive();
    const accountsSnapshot = await readSessionData(databaseService.get<TAccount[]>(FB_PATH.ACCOUNTS));
    this.assertActive();
    const transactionsSnapshot = await readSessionData(databaseService.get<TTransactions[]>(FB_PATH.TRANSACTIONS));

    return {
      accounts: Object.values(accountsSnapshot?.data ?? {}),
      transactions: Object.values(transactionsSnapshot?.data ?? {}),
    };
  }
}
