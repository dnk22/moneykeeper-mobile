import { withDatabaseConnection } from './database.lifecycle';
import { runScopedDatabaseWork } from '../operations/database.scope';
import { normalizeDatabaseError } from '../shared/database.error';
import type { DatabaseWork } from '../shared/database.types';

export { closeDatabase, initializeDatabase } from './database.lifecycle';
export { clearDatabase } from '../operations/database.cleanup';
export { withDatabaseTransaction } from '../operations/database.transaction';
export type { DatabaseExecutor } from '../shared/database.types';

export const withDatabase = <T>(work: DatabaseWork<T>): Promise<T> =>
  withDatabaseConnection(async ({ driver }) => {
    try {
      return await runScopedDatabaseWork(driver, work);
    } catch (error) {
      throw normalizeDatabaseError(error, 'QUERY_FAILED', 'query');
    }
  });
