import { requireCurrentUid } from 'core/firebase/auth/auth.client';
// src/services/user/Transactions.ts
import type { TTransactions } from '../../types/transaction.types';
import { FB_PATH } from 'core/firebase/database/database.paths';
import {
  setUserData,
  updateUserData,
  removeUserData,
  removeUserLocations,
} from 'core/firebase/database/database.client';
import { convertDataToFb } from 'core/firebase/shared/firebase.payload';
import { FirebaseResponse } from 'core/firebase';

export class Transactions {
  private static instance: Transactions;

  private constructor() {}

  public static getInstance(): Transactions {
    if (!Transactions.instance) {
      Transactions.instance = new Transactions();
    }
    return Transactions.instance;
  }

  public async addNewTransaction({
    transaction,
  }: {
    transaction: Partial<TTransactions>;
  }): Promise<FirebaseResponse<void>> {
    const updatedTransaction = convertDataToFb(transaction);
    await setUserData(
      requireCurrentUid(),
      `${FB_PATH.TRANSACTIONS}/${transaction.id}`,
      updatedTransaction,
    );
    return { data: undefined, error: null };
  }

  public async updateTransaction({
    transaction,
  }: {
    transaction: Partial<TTransactions>;
  }): Promise<FirebaseResponse<object>> {
    const updatedTransaction = convertDataToFb(transaction);
    await updateUserData(
      requireCurrentUid(),
      `${FB_PATH.TRANSACTIONS}/${transaction.id}`,
      updatedTransaction,
    );
    return { data: updatedTransaction, error: null };
  }

  public async deleteTransactionById(transactionId: string): Promise<FirebaseResponse<void>> {
    await removeUserData(requireCurrentUid(), `${FB_PATH.TRANSACTIONS}/${transactionId}`);
    return { data: undefined, error: null };
  }

  public async deleteTransactions(ids: string[]): Promise<FirebaseResponse<void>> {
    const pathIdsDelete = ids.map((id) => `${FB_PATH.TRANSACTIONS}/${id}`);
    await removeUserLocations(requireCurrentUid(), pathIdsDelete);
    return { data: undefined, error: null };
  }
}

export const transactionsFb = Transactions.getInstance();
