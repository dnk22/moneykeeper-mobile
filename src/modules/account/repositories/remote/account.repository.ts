import { requireCurrentUid } from 'core/firebase/auth/auth.client';
// src/services/user/Accounts.ts
import type { TAccount } from '../../types/account.types';
import { FB_PATH } from 'core/firebase/database/database.paths';
import { FirebaseResponse } from 'core/firebase';
import {
  setUserData,
  updateUserData,
  removeUserData,
} from 'core/firebase/database/database.client';
import { convertDataToFb } from 'core/firebase/shared/firebase.payload';

export class Accounts {
  private static instance: Accounts;

  private constructor() {}

  public static getInstance(): Accounts {
    if (!Accounts.instance) {
      Accounts.instance = new Accounts();
    }
    return Accounts.instance;
  }

  public async addNewAccount({
    account,
  }: {
    account: Partial<TAccount>;
  }): Promise<FirebaseResponse<void>> {
    const updatedAccount = convertDataToFb(account);
    await setUserData(requireCurrentUid(), `${FB_PATH.ACCOUNTS}/${account.id}`, updatedAccount);
    return { data: undefined, error: null };
  }

  public async updateAccount({
    account,
  }: {
    account: Partial<TAccount>;
  }): Promise<FirebaseResponse<object>> {
    const updatedAccount = convertDataToFb(account);
    await updateUserData(requireCurrentUid(), `${FB_PATH.ACCOUNTS}/${account.id}`, updatedAccount);
    return { data: updatedAccount, error: null };
  }

  public async deleteAccountById(accountId: string): Promise<FirebaseResponse<void>> {
    await removeUserData(requireCurrentUid(), `${FB_PATH.ACCOUNTS}/${accountId}`);
    return { data: undefined, error: null };
  }
}

export const accountsFb = Accounts.getInstance();
