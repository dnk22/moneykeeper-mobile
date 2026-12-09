import { getInitialBanks } from 'modules/bank/repositories/remote';
import { readSessionData } from '../../core/firebase/read-session-data';
import type { TAccount } from 'modules/account/types';
import type { TTransactions } from 'modules/transaction/types';
import { TBank } from 'modules/bank/types';
import { TTransactionsCategory } from 'modules/category/types';
import { InitializerDataSource } from 'services/initialization/types';
import { databaseService } from './services/database';
import { FB_PATH } from '../../core/firebase/config';
import { TSettings } from 'modules/settings/types';
import defaultSettings from 'modules/settings/constants/settings.defaults';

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
    return getInitialBanks(() => this.assertActive());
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
