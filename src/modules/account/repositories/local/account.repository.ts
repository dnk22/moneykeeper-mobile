import { and, eq, max, ne, sql } from 'drizzle-orm';
import { withDatabase, type DatabaseExecutor } from 'core/database/client/database.client';
import { accountTable, balanceTable } from 'core/database/schema/database.schema';
import { sanitizeSearchPattern } from 'core/database/shared/database.search';
import { createLocalRecordId } from 'core/database/shared/database.id';
import type { TAccount, TGetAllAccountsOptions } from '../../types/account.types';
import { createAccountValues, updateAccountValues, type AccountRow } from './account.record';

type AccountDetails = Omit<AccountRow, 'isActive' | 'isCCReminder' | 'excludeReport'> & {
  isActive: 0 | 1;
  isCCReminder: 0 | 1;
  excludeReport: 0 | 1 | null;
};
type AccountListRow = Pick<
  AccountDetails,
  'id' | 'accountName' | 'accountLogo' | '_status' | 'isActive' | 'accountTypeId' | 'sortOrder'
> & { closingAmount: number | null };

async function findAccount(db: DatabaseExecutor, id: string): Promise<AccountRow | undefined> {
  const [row] = await db.select().from(accountTable).where(eq(accountTable.id, id)).limit(1);
  return row;
}

export async function upsertBootstrapAccount(db: DatabaseExecutor, account: TAccount) {
  const row = await findAccount(db, account.id);
  if (row) {
    await db
      .update(accountTable)
      .set(updateAccountValues(row, account))
      .where(eq(accountTable.id, row.id));
  } else {
    await db.insert(accountTable).values(createAccountValues(account.id, account));
  }
}

async function markAndRemoveBalances(db: DatabaseExecutor, ids: string[]) {
  for (const id of ids) {
    await db.update(accountTable).set({ _status: 'deleted' }).where(eq(accountTable.id, id));
    await db
      .delete(balanceTable)
      .where(and(eq(balanceTable.accountId, id), ne(balanceTable._status, 'deleted')));
  }
}

export class AccountLocalQuery {
  private static instance: AccountLocalQuery;
  private constructor() {}

  public static getInstance(): AccountLocalQuery {
    return (AccountLocalQuery.instance ??= new AccountLocalQuery());
  }

  public async getAccounts({
    text = '',
    excludeId = '',
    isInActive = false,
  }: TGetAllAccountsOptions = {}) {
    // Previous search translated each non-ASCII alphanumeric into the single-char LIKE wildcard.
    const prefix = text ? `${sanitizeSearchPattern(text)}%` : undefined;
    return withDatabase((db) =>
      db.all<AccountListRow>(sql`
      WITH LatestBalance AS (
        SELECT b.accountId, b.closingAmount
        FROM balance b
        WHERE b.id = (
          SELECT id FROM balance WHERE accountId = b.accountId
          ORDER BY dateRecord DESC, id DESC LIMIT 1
        )
      )
      SELECT acc.id, acc.accountName, acc.accountLogo, acc._status, acc.isActive,
             acc.accountTypeId, acc.sortOrder, bal.closingAmount
      FROM account acc
      LEFT JOIN LatestBalance bal ON bal.accountId = acc.id
      WHERE acc._status != 'deleted'
        ${excludeId ? sql`AND acc.id != ${excludeId}` : sql.empty()}
        ${prefix ? sql`AND acc.accountName LIKE ${prefix}` : sql.empty()}
        ${isInActive ? sql`AND acc.isActive = 0` : sql.empty()}
      ORDER BY acc.sortOrder ASC
    `),
    );
  }

  public async getAccountById(id: string): Promise<AccountDetails | undefined>;
  public async getAccountById(
    id: string,
    fields: readonly ['accountLogo', 'accountName'],
  ): Promise<Pick<AccountDetails, 'accountLogo' | 'accountName'> | undefined>;
  public async getAccountById(id: string, fields?: readonly ['accountLogo', 'accountName']) {
    const columns = fields ? sql`accountLogo, accountName` : sql`*`;
    return withDatabase((db) =>
      db.get<AccountDetails>(sql`
      SELECT ${columns} FROM account WHERE id = ${id} AND _status != 'deleted'
    `),
    );
  }

  public async getFirstActiveAccount() {
    return withDatabase(async (db) => {
      const [row] = await db
        .select()
        .from(accountTable)
        .where(and(ne(accountTable._status, 'deleted'), eq(accountTable.isActive, true)))
        .limit(1);
      return row ?? null;
    });
  }

  public async addAccount(accountData: Partial<TAccount>) {
    return withDatabase(async (db) => {
      const [maxOrder] = await db
        .select({ sortOrder: max(accountTable.sortOrder) })
        .from(accountTable)
        .where(ne(accountTable._status, 'deleted'));
      const [account] = await db
        .insert(accountTable)
        .values(
          createAccountValues(createLocalRecordId(), {
            ...accountData,
            sortOrder: (maxOrder?.sortOrder || 0) + 1,
            accountName: accountData.accountName || '',
            initialAmount: accountData.initialAmount || 0,
            accountTypeId: accountData.accountTypeId || 0,
            isActive: accountData.isActive ?? true,
            isCCReminder: accountData.isCCReminder ?? false,
            creditCardReminderList: accountData.creditCardReminderList ?? '',
            creditCardStatementDay: accountData.creditCardStatementDay ?? 1,
            creditCardDayAfterStatement: accountData.creditCardDayAfterStatement ?? 0,
          }),
        )
        .returning();
      if (!account) throw new Error('Account insert did not return a record');
      return { id: account.id, initialAmount: account.initialAmount, syncPayload: account };
    });
  }

  public async updateAccount({ id, accountData }: { id: string; accountData: Partial<TAccount> }) {
    return withDatabase(async (db) => {
      const previous = await findAccount(db, id);
      if (!previous) throw new Error('Account not found');
      const [account] = await db
        .update(accountTable)
        .set(updateAccountValues(previous, accountData))
        .where(eq(accountTable.id, id))
        .returning();
      if (!account) throw new Error('Account update did not return a record');
      return {
        isInitialAmountChanged: previous.initialAmount !== account.initialAmount,
        updatedAccount: {
          id: account.id,
          initialAmount: account.initialAmount,
          syncPayload: account,
        },
      };
    });
  }

  public async changeAccountStatusById(id: string): Promise<void> {
    await withDatabase(async (db) => {
      const row = await findAccount(db, id);
      if (!row) throw new Error('Account not found');
      await db
        .update(accountTable)
        .set(updateAccountValues(row, { isActive: !row.isActive }))
        .where(eq(accountTable.id, id));
    });
  }

  public async deleteAccountById(id: string): Promise<void> {
    await withDatabase(async (db) => {
      if (!(await findAccount(db, id))) throw new Error('Account not found');
      await markAndRemoveBalances(db, [id]);
    });
  }

  public async deleteAllAccounts(): Promise<void> {
    await withDatabase(async (db) => {
      const rows = await db
        .select({ id: accountTable.id })
        .from(accountTable)
        .where(ne(accountTable._status, 'deleted'));
      await markAndRemoveBalances(
        db,
        rows.map(({ id }) => id),
      );
    });
  }
}

export const accountLocalQuery = AccountLocalQuery.getInstance();
