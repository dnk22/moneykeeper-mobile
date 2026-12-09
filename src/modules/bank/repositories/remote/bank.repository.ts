import { readSessionData } from 'core/firebase/read-session-data';
import { FB_PATH } from 'core/firebase/config';
import { databaseService } from 'services/firebase/services/database';
import type { TBank } from '../../types/bank.types';

export async function getInitialBanks(assertActive: () => void): Promise<TBank[]> {
  assertActive();
  const bankDefault = await readSessionData(databaseService.getDefaultPath<TBank[]>(FB_PATH.DEFAULT_DATA_BANKS));
  assertActive();
  const banksOfUser = await readSessionData(databaseService.get<TBank[]>(FB_PATH.BANKS));
  return [...(banksOfUser?.data || []), ...(bankDefault?.data || [])] as TBank[];
}
