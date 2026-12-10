import { readSessionData } from 'core/firebase/shared/firebase.timeout';
import { FB_PATH } from 'core/firebase/database/database.paths';
import { readDefaultData, readUserData } from 'core/firebase/database/database.client';
import type { TBank } from '../../types/bank.types';

export async function getInitialBanks(uid: string, assertActive: () => void): Promise<TBank[]> {
  assertActive();
  const bankDefault = await readSessionData(readDefaultData<TBank[]>(FB_PATH.DEFAULT_DATA_BANKS));
  assertActive();
  const banksOfUser = await readSessionData(readUserData<TBank[]>(uid, FB_PATH.BANKS));
  return [...(banksOfUser || []), ...(bankDefault || [])];
}
