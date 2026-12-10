import { sql } from 'drizzle-orm';

import { quarantineDatabaseDriver, withDatabaseConnection } from '../client/database.lifecycle';
import { DatabaseError, normalizeDatabaseError } from '../shared/database.error';
import type { DatabaseWork } from '../shared/database.types';
import { runScopedDatabaseWork } from './database.scope';

// The official adapter executes every statement on the owned connection. Run
// the boundaries explicitly because RC.6's transaction helper suppresses a
// failed rollback. No native transaction or another scoped access is nested.
export const withDatabaseTransaction = <T>(work: DatabaseWork<T>): Promise<T> =>
  withDatabaseConnection(async ({ driver, admin }) => {
    try {
      await admin.run(sql`BEGIN`);
    } catch (error) {
      await quarantineDatabaseDriver(driver);
      throw new DatabaseError('TRANSACTION_UNCERTAIN', 'transaction', error);
    }

    let result: T;
    try {
      result = await runScopedDatabaseWork(driver, work);
    } catch (error) {
      try {
        await admin.run(sql`ROLLBACK`);
      } catch {
        await quarantineDatabaseDriver(driver);
        throw new DatabaseError('TRANSACTION_UNCERTAIN', 'transaction', error);
      }
      throw normalizeDatabaseError(error, 'TRANSACTION_FAILED', 'transaction');
    }

    try {
      await admin.run(sql`COMMIT`);
      return result;
    } catch (error) {
      try {
        await admin.run(sql`ROLLBACK`);
      } catch {
        // The failure returned by COMMIT remains the primary cause.
      }
      await quarantineDatabaseDriver(driver);
      throw new DatabaseError('TRANSACTION_UNCERTAIN', 'transaction', error);
    }
  });
