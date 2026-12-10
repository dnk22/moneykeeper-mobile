import { and, asc, desc, eq, gt, inArray, isNull, lt, max, ne, or } from 'drizzle-orm';
import {
  withDatabase,
  withDatabaseTransaction,
  type DatabaseExecutor,
} from 'core/database/client/database.client';
import { balanceTable } from 'core/database/schema/database.schema';
import {
  columnDate,
  columnNumber,
  columnText,
  updatedSyncMetadata,
} from 'core/database/shared/database-compatibility';
import { createLocalRecordId } from 'core/database/shared/database.id';
import type { TBalance } from '../../types/balance.types';

function matchesStoredAccount(accountId: string | null) {
  return accountId === null
    ? isNull(balanceTable.accountId)
    : eq(balanceTable.accountId, accountId);
}

function balanceAmounts(data: TBalance) {
  return {
    openAmount: columnNumber(data.openAmount) ?? 0,
    movementAmount: columnNumber(data.movementAmount) ?? 0,
    closingAmount: columnNumber(data.closingAmount) ?? 0,
  };
}

function createBalanceValues(data: TBalance, id: number) {
  return {
    id: createLocalRecordId(),
    _id: id,
    accountId: columnText(data.accountId),
    transactionId: columnText(data.transactionId),
    dateRecord: columnDate(data.dateRecord),
    ...balanceAmounts(data),
  };
}

async function getLatestAccountBalanceByDate(
  db: DatabaseExecutor,
  accountId: string | null,
  date: number,
) {
  const [row] = await db
    .select({
      closingAmount: balanceTable.closingAmount,
      dateRecord: balanceTable.dateRecord,
    })
    .from(balanceTable)
    .where(
      and(
        eq(balanceTable.accountId, String(accountId)),
        or(lt(balanceTable.dateRecord, date), isNull(balanceTable.dateRecord)),
      ),
    )
    .orderBy(desc(balanceTable.dateRecord), desc(balanceTable._id))
    .limit(1);
  return row;
}

async function getAllBalanceAfterDate(
  db: DatabaseExecutor,
  accountId: string | null,
  date: number,
) {
  return db
    .select()
    .from(balanceTable)
    .where(and(eq(balanceTable.accountId, String(accountId)), gt(balanceTable.dateRecord, date)))
    .orderBy(asc(balanceTable.dateRecord), asc(balanceTable.id));
}

export async function deleteBalancesByTransactionIdsInScope(db: DatabaseExecutor, ids: string[]) {
  if (!ids.length) return;
  await db
    .delete(balanceTable)
    .where(and(inArray(balanceTable.transactionId, ids), ne(balanceTable._status, 'deleted')));
}

export class BalanceLocalDataSource {
  private static instance: BalanceLocalDataSource;
  private constructor() {}

  public static getInstance(): BalanceLocalDataSource {
    return (BalanceLocalDataSource.instance ??= new BalanceLocalDataSource());
  }

  public async calculateBalanceAccountByDate({
    accountId,
    date = 0,
  }: {
    accountId: string | null;
    date?: number | Date;
  }) {
    try {
      const latest = await withDatabase((db) =>
        getLatestAccountBalanceByDate(db, accountId, new Date(date).getTime()),
      );
      let closingAmount = latest?.closingAmount || 0;
      const rows = await withDatabase((db) =>
        getAllBalanceAfterDate(db, accountId, latest?.dateRecord || 0),
      );
      if (!rows.length) return;

      const updates = rows.map((row) => {
        const openAmount = closingAmount;
        closingAmount = openAmount + row.movementAmount;
        return { id: row.id, openAmount, closingAmount };
      });
      return await withDatabaseTransaction(async (db) => {
        // The previous SQL batch updated amounts without changing sync metadata.
        for (const { id, openAmount, closingAmount: closing } of updates) {
          await db
            .update(balanceTable)
            .set({ openAmount, closingAmount: closing })
            .where(eq(balanceTable.id, id));
        }
        return true;
      });
    } catch (cause) {
      throw new Error('UD-BAL-CAL', { cause });
    }
  }

  public async getCurrentAccountBalance(accountId: string) {
    return withDatabase(async (db) => {
      const [row] = await db
        .select({
          closingAmount: balanceTable.closingAmount,
          dateRecord: balanceTable.dateRecord,
        })
        .from(balanceTable)
        .where(eq(balanceTable.accountId, String(accountId)))
        .orderBy(desc(balanceTable.dateRecord), desc(balanceTable.id))
        .limit(1);
      return row;
    });
  }

  public async addNewBalance(balanceData: TBalance) {
    const balance = await withDatabase(async (db) => {
      const [latest] = await db.select({ maxId: max(balanceTable._id) }).from(balanceTable);
      const [row] = await db
        .insert(balanceTable)
        .values(createBalanceValues(balanceData, (latest?.maxId ?? 0) + 1))
        .returning();
      if (!row) throw new Error('Balance insert did not return a record');
      return row;
    });
    if (balance.dateRecord !== null) {
      await this.calculateBalanceAccountByDate({
        accountId: balance.accountId,
        date: balance.dateRecord,
      });
    }
    return {
      ...balance,
      dateRecord: balance.dateRecord === null ? null : new Date(balance.dateRecord),
    };
  }

  public async updateBalance(balanceData: TBalance) {
    const updated = await withDatabase(async (db) => {
      const conditions = and(
        matchesStoredAccount(balanceData.accountId),
        balanceData.transactionId
          ? eq(balanceTable.transactionId, balanceData.transactionId)
          : isNull(balanceTable.dateRecord),
        ne(balanceTable._status, 'deleted'),
      );
      const [existing] = await db.select().from(balanceTable).where(conditions).limit(1);
      if (!existing) return null;

      const values = {
        accountId: columnText(balanceData.newAccountId || balanceData.accountId),
        transactionId: columnText(balanceData.transactionId),
        ...balanceAmounts(balanceData),
        dateRecord: columnDate(balanceData.dateRecord),
      };
      const [row] = await db
        .update(balanceTable)
        .set({
          ...values,
          ...updatedSyncMetadata(existing, existing, values, Object.keys(values)),
        })
        .where(eq(balanceTable.id, existing.id))
        .returning();
      if (!row) throw new Error('Balance update did not return a record');
      return row;
    });

    if (!updated) {
      await this.addNewBalance(balanceData);
    } else {
      await this.calculateBalanceAccountByDate({
        accountId: updated.accountId,
        date: balanceData.dateRecord,
      });
    }
    return true;
  }

  public async deleteBalance({
    accountId,
    transactionId,
  }: {
    accountId: string | null;
    transactionId: string;
  }) {
    try {
      const deleted = await withDatabase(async (db) => {
        const conditions = and(
          matchesStoredAccount(accountId),
          eq(balanceTable.transactionId, transactionId),
          ne(balanceTable._status, 'deleted'),
        );
        const [row] = await db.select().from(balanceTable).where(conditions).limit(1);
        await db.delete(balanceTable).where(conditions);
        return row;
      });
      if (deleted) {
        await this.calculateBalanceAccountByDate({
          accountId,
          date: deleted.dateRecord ?? 0,
        });
      }
    } catch (cause) {
      throw new Error('DEL-BAL', { cause });
    }
  }

  public async deleteBalancesByTransactionIds(ids: string[]) {
    await withDatabase((db) => deleteBalancesByTransactionIdsInScope(db, ids));
  }

  public async addMultipleBalances(balances: TBalance[]) {
    await withDatabaseTransaction(async (db) => {
      for (const balance of balances) {
        await db.insert(balanceTable).values(createBalanceValues(balance, 0));
      }
    });
  }
}

export const balanceLocalQuery = BalanceLocalDataSource.getInstance();
