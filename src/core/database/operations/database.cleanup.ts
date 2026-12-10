import { ne } from 'drizzle-orm';

import { readDatabaseIdentity } from '../migrations/migration.runner';
import {
  accountTable,
  balanceTable,
  bankTable,
  categoryTable,
  contactTable,
  syncQueueTable,
  transactionTable,
} from '../schema/database.schema';
import { DatabaseError } from '../shared/database.error';
import { withDatabaseTransaction } from './database.transaction';

// Preserve the original collection order and its filtered deletion scope:
// Watermelon Query.fetch() excludes soft-deleted rows, even when used by
// destroyAllPermanently(). The owner/session workflow controls when to clear.
export const clearDatabase = (expectedIdentity: string): Promise<void> =>
  withDatabaseTransaction(async (db) => {
    if ((await readDatabaseIdentity(db)) !== expectedIdentity) {
      throw new DatabaseError('INVALID_SCOPE', 'clear');
    }

    for (const table of [
      syncQueueTable,
      transactionTable,
      accountTable,
      balanceTable,
      contactTable,
      categoryTable,
      bankTable,
    ]) {
      await db.delete(table).where(ne(table._status, 'deleted'));
    }
  });
