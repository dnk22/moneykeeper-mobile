import { and, eq, ne, or, sql } from 'drizzle-orm';
import { withDatabase, type DatabaseExecutor } from 'core/database/client/database.client';
import { transactionTable } from 'core/database/schema/database.schema';
import { createLocalRecordId } from 'core/database/shared/database.id';
import { deleteBalancesByTransactionIdsInScope } from 'modules/balance/repositories/local';
import { categoriesLocalQuery } from 'modules/category/repositories/local';
import { TRANSACTION_TYPE } from '../../constants/transaction.constants';
import type {
  GetTransactionByDateOptions,
  GetTransactionsListByMonthOptions,
  TTransactionDetail,
  TTransactionListItem,
  TTransactions,
} from '../../types/transaction.types';
import {
  createTransactionValues,
  updateTransactionValues,
  type TransactionRow,
} from './transaction.record';

async function findTransaction(db: DatabaseExecutor, id: string) {
  const [row] = await db
    .select()
    .from(transactionTable)
    .where(eq(transactionTable.id, id))
    .limit(1);
  return row;
}

export async function upsertBootstrapTransaction(db: DatabaseExecutor, transaction: TTransactions) {
  const row = await findTransaction(db, transaction.id);
  if (row) {
    await db
      .update(transactionTable)
      .set(updateTransactionValues(row, transaction))
      .where(eq(transactionTable.id, row.id));
  } else {
    await db.insert(transactionTable).values(createTransactionValues(transaction.id, transaction));
  }
}

function writtenTransaction(row: TransactionRow) {
  return {
    id: row.id,
    amount: row.amount,
    toAmount: row.toAmount,
    recordAt: new Date(row.recordAt),
    accountId: row.accountId,
    toAccountId: row.toAccountId,
    syncPayload: row,
  };
}

const historyColumns = sql`
  tran.id, tran.accountId, tran.toAccountId, tran.categoryId, tran.transactionType,
  tran.descriptions, tran.recordAt, bal._id, tCategory.icon AS categoryIcon,
  tCategory.categoryName AS categoryName, bal.closingAmount, bal.movementAmount AS amount
`;

function queryAccountHistory(accountId: string, range?: { start: number; end: number }) {
  return sql`
    SELECT ${historyColumns},
      CASE WHEN tran.accountId = ${accountId} THEN accTo.accountName
           WHEN tran.toAccountId = ${accountId} THEN acc.accountName
      END AS accountName
    FROM finance_transaction tran
    LEFT JOIN transaction_category tCategory ON tCategory.id = tran.categoryId
    LEFT JOIN balance bal ON bal.transactionId = tran.id AND bal.accountId = ${accountId}
    LEFT JOIN account acc ON acc.id = tran.accountId
    LEFT JOIN account accTo ON accTo.id = tran.toAccountId
    WHERE tran._status != 'deleted' AND (tran.accountId = ${accountId} OR tran.toAccountId = ${accountId})
      ${range ? sql`AND tran.recordAt BETWEEN ${range.start} AND ${range.end}` : sql.empty()}
    ORDER BY tran.recordAt DESC, bal._id DESC
  `;
}

function utcStart(date: string | Date | undefined): number {
  return date === undefined ? NaN : new Date(new Date(date).setUTCHours(0, 0, 0, 0)).getTime();
}

function utcEnd(date: string | Date | undefined): number {
  return date === undefined ? NaN : new Date(new Date(date).setUTCHours(23, 59, 59, 999)).getTime();
}

export class TransactionLocalDataSource {
  private static instance: TransactionLocalDataSource;
  private constructor() {}

  public static getInstance(): TransactionLocalDataSource {
    return (TransactionLocalDataSource.instance ??= new TransactionLocalDataSource());
  }

  public async getUniqueTransactionDates(accountId: string) {
    return withDatabase((db) =>
      db.all<{ date: string }>(sql`
      SELECT DISTINCT strftime('%Y-%m-%d', datetime(recordAt / 1000, 'unixepoch')) AS date
      FROM finance_transaction
      WHERE _status != 'deleted' AND (accountId = ${accountId} OR toAccountId = ${accountId})
      ORDER BY recordAt DESC
    `),
    );
  }

  public async getTransactionsListByMonth({
    accountId,
    startDate,
    endDate,
    getAll = false,
  }: GetTransactionsListByMonthOptions) {
    // Legacy truthy getAll selects the statement window; false keeps the unbounded history.
    const inWindow = typeof getAll === 'string' ? getAll === 'true' : Boolean(getAll);
    const range = inWindow ? { start: utcStart(startDate), end: utcEnd(endDate) } : undefined;
    if (range && !(Number.isFinite(range.start) && Number.isFinite(range.end))) {
      throw new Error('Invalid transaction history date range');
    }
    return withDatabase((db) =>
      db.all<TTransactionListItem>(queryAccountHistory(accountId, range)),
    );
  }

  public async getTransactionsListByDate({ date, accountId }: GetTransactionByDateOptions) {
    const range = { start: utcStart(date), end: utcEnd(date) };
    if (!(Number.isFinite(range.start) && Number.isFinite(range.end))) {
      throw new Error('Invalid transaction history date range');
    }
    return withDatabase((db) =>
      db.all<TTransactionListItem>(queryAccountHistory(accountId, range)),
    );
  }

  public async getTransactionById(id: string) {
    return withDatabase(
      async (db) =>
        (await db.get<TTransactionDetail>(sql`
      SELECT * FROM finance_transaction WHERE id = ${id} AND _status != 'deleted'
    `)) ?? null,
    );
  }

  public async getRecentTransactions(limit: number) {
    return withDatabase((db) =>
      db.all<TTransactionListItem>(sql`
      SELECT ${historyColumns}, acc.accountName, accTo.accountName AS toAccountName
      FROM finance_transaction tran
      LEFT JOIN transaction_category tCategory ON tCategory.id = tran.categoryId
      LEFT JOIN balance bal ON bal.transactionId = tran.id AND bal.accountId = tran.accountId
      LEFT JOIN account acc ON acc.id = tran.accountId
      LEFT JOIN account accTo ON accTo.id = tran.toAccountId
      WHERE tran._status != 'deleted'
      ORDER BY tran.recordAt DESC, bal._id DESC
      LIMIT ${limit}
    `),
    );
  }

  public async addNewTransaction(transactionData: TTransactions) {
    const created = await withDatabase(async (db) => {
      const [row] = await db
        .insert(transactionTable)
        .values(createTransactionValues(createLocalRecordId(), transactionData))
        .returning();
      if (!row) throw new Error('Transaction insert did not return a record');
      return row;
    });
    if (created.categoryId) await categoriesLocalQuery.updateCategoryUseCount(created.categoryId);
    return writtenTransaction(created);
  }

  public async updateTransaction({ id, data }: { id: string; data: Omit<TTransactions, 'id'> }) {
    try {
      const { previous, updated } = await withDatabase(async (db) => {
        const previous = await findTransaction(db, id);
        if (!previous) throw new Error('Transaction not found');
        const [updated] = await db
          .update(transactionTable)
          .set(updateTransactionValues(previous, data))
          .where(eq(transactionTable.id, id))
          .returning();
        if (!updated) throw new Error('Transaction update did not return a record');
        return { previous, updated };
      });

      if (previous.categoryId !== data.categoryId) {
        await categoriesLocalQuery.updateCategoryUseCount(data.categoryId);
      }

      return {
        isUpdateBalance:
          previous.amount !== data.amount ||
          previous.recordAt !== data.recordAt ||
          previous.accountId !== data.accountId ||
          previous.toAccountId !== data.toAccountId,
        transactionUpdated: writtenTransaction(updated),
        prevTransaction: {
          accountId: previous.accountId,
          toAccountId: previous.toAccountId,
          recordAt: previous.recordAt,
        },
      };
    } catch (cause) {
      throw new Error('Transaction operation failed: UPD-TRANS', { cause });
    }
  }

  public async softDeleteTransactionById(id: string) {
    try {
      return await withDatabase(async (db) => {
        const [row] = await db
          .update(transactionTable)
          .set({ _status: 'deleted' })
          .where(eq(transactionTable.id, id))
          .returning();
        if (!row) throw new Error('Transaction not found');
        return writtenTransaction(row);
      });
    } catch (cause) {
      throw new Error('Transaction operation failed: DEL-TRANS', { cause });
    }
  }

  public async clearTransactionsForAccount(accountId: string) {
    try {
      return await withDatabase(async (db) => {
        const matching = or(
          eq(transactionTable.toAccountId, accountId),
          eq(transactionTable.accountId, accountId),
        );
        const active = and(matching, ne(transactionTable._status, 'deleted'));
        const transferRows = await db
          .select({ id: transactionTable.id })
          .from(transactionTable)
          .where(and(active, eq(transactionTable.transactionType, TRANSACTION_TYPE.TRANSFER)));
        await deleteBalancesByTransactionIdsInScope(
          db,
          transferRows.map(({ id }) => id),
        );

        // Deliberately retains the legacy GROUP BY/HAVING predicate and includes soft-deleted rows.
        const accountBalanceRecalculation = await db.all<{
          accountId: string;
          recordAt: number;
        }>(sql`
          SELECT accountId, recordAt FROM finance_transaction
          WHERE toAccountId = ${accountId} OR accountId = ${accountId}
          GROUP BY accountId HAVING MIN(recordAt)
        `);

        const rows = await db
          .select({ id: transactionTable.id })
          .from(transactionTable)
          .where(active);
        await db.delete(transactionTable).where(active);
        return { accountBalanceRecalculation, transactionIds: rows.map(({ id }) => id) };
      });
    } catch (cause) {
      throw new Error('Transaction operation failed: DEL-ALL-REL', { cause });
    }
  }
}

export const transactionLocalQuery = TransactionLocalDataSource.getInstance();
