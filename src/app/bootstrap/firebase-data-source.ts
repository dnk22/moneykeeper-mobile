import { requireCurrentUid } from 'core/firebase/auth/auth.client';
import { getInitialBanks } from 'modules/bank/repositories/remote';
import { readSessionData } from 'core/firebase/shared/firebase.timeout';
import type { TAccount } from 'modules/account/types';
import type { TTransactions } from 'modules/transaction/types';
import type { TBank } from 'modules/bank/types';
import type { TTransactionsCategory } from 'modules/category/types';
import type { InitializerDataSource } from './initialization.types';
import { readDefaultData, readUserData } from 'core/firebase/database/database.client';
import { FB_PATH } from 'core/firebase/database/database.paths';
import type { TSettings } from 'modules/settings/types';
import defaultSettings from 'modules/settings/constants/settings.defaults';

export class FirebaseDataSource implements InitializerDataSource {
  private readonly uid = requireCurrentUid();

  constructor(private readonly assertActive: () => void) {}

  async getCategories(): Promise<TTransactionsCategory[]> {
    this.assertActive();
    const snapshot = await readSessionData(
      readDefaultData<TTransactionsCategory[]>(FB_PATH.DEFAULT_DATA_CATEGORIES),
    );
    return snapshot ?? [];
  }

  async getBanks(): Promise<TBank[]> {
    return getInitialBanks(this.uid, () => this.assertActive());
  }

  async getAppSettings(): Promise<TSettings> {
    this.assertActive();
    const snapshot = await readSessionData(readUserData<TSettings>(this.uid, FB_PATH.SETTINGS));
    return snapshot ?? defaultSettings;
  }

  async getAccountData(): Promise<{ accounts: TAccount[]; transactions: TTransactions[] }> {
    this.assertActive();
    const accountsSnapshot = await readSessionData(
      readUserData<TAccount[]>(this.uid, FB_PATH.ACCOUNTS),
    );
    this.assertActive();
    const transactionsSnapshot = await readSessionData(
      readUserData<TTransactions[]>(this.uid, FB_PATH.TRANSACTIONS),
    );

    return {
      accounts: Object.values(accountsSnapshot ?? {}),
      transactions: Object.values(transactionsSnapshot ?? {}),
    };
  }
}
