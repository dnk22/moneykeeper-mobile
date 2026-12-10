import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { open } from '@op-engineering/op-sqlite';
import { eq, sql } from 'drizzle-orm';

import {
  clearDatabase,
  closeDatabase,
  initializeDatabase,
  withDatabase,
  withDatabaseTransaction,
} from '../client/database.client';
import { LOCAL_DATABASE_FILE } from '../client/database.config';
import { createDrizzleClient } from '../client/database.connection';
import { migrations } from '../migrations/generated/database.migrations';
import { runDatabaseMigrations } from '../migrations/migration.runner';
import { accountTable, contactTable, syncQueueTable } from '../schema/database.schema';
import { createLocalRecordId } from '../shared/database.id';
import { createNodeSQLiteDriver } from '../test-support/node-sqlite.driver';

jest.mock('@op-engineering/op-sqlite', () => ({ open: jest.fn() }));

const mockOpen = jest.mocked(open);
let directory;
let beforeExecute;
let beforeClose;

const deferred = () => {
  let resolve = () => undefined;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'moneykeeper-test-sqlite-'));
  beforeExecute = () => undefined;
  beforeClose = () => undefined;
  mockOpen.mockReset();
  // Inject only the public driver functions used by Core and the adapter.
  mockOpen.mockImplementation(({ name }) =>
    createNodeSQLiteDriver(
      join(directory, name),
      (statement) => beforeExecute(statement),
      () => beforeClose(),
    ),
  );
});

afterEach(async () => {
  beforeClose = () => undefined;
  await closeDatabase();
  rmSync(directory, { recursive: true, force: true });
});

test('deduplicates initialization and rejects operations before readiness', async () => {
  await expect(withDatabase(async (db) => db.select().from(accountTable))).rejects.toMatchObject({
    code: 'NOT_READY',
  });
  const starting = initializeDatabase();
  expect(initializeDatabase()).toBe(starting);
  await expect(withDatabase(async (db) => db.select().from(accountTable))).rejects.toMatchObject({
    code: 'NOT_READY',
  });
  await expect(starting).resolves.toMatch(/^[a-f0-9]{32}$/);
  expect(mockOpen.mock.calls).toEqual([[{ name: LOCAL_DATABASE_FILE }]]);
});

test('typed CRUD, raw results, quote binding, booleans and numeric affinity survive reopen', async () => {
  const legacyPath = join(directory, 'personalExpense');
  writeFileSync(legacyPath, 'legacy-sentinel');
  expect(createLocalRecordId()).toMatch(/^[0-9A-Za-z]{16}$/);
  const identity = await initializeDatabase();
  const record = {
    id: 'remote-account',
    accountName: "Châu's _Wallet%",
    initialAmount: 12.75,
    isActive: true,
  };
  const added = await withDatabase(async (db) =>
    db.insert(accountTable).values(record).returning(),
  );
  expect(added[0]).toMatchObject({ ...record, excludeReport: null, _status: 'created' });
  await withDatabase(async (db) =>
    db.update(accountTable).set({ excludeReport: false }).where(eq(accountTable.id, record.id)),
  );
  const missing = await withDatabase(async (db) =>
    db.get(sql`SELECT id FROM account WHERE id = ${'another-account'}`),
  );
  expect(missing).toBeUndefined();
  await closeDatabase();
  await expect(initializeDatabase()).resolves.toBe(identity);
  const raw = await withDatabase(async (db) =>
    db.get(sql`
    SELECT initialAmount, typeof(initialAmount) AS affinity, excludeReport
    FROM account WHERE accountName = ${record.accountName}
  `),
  );
  expect(raw).toEqual({ initialAmount: 12.75, affinity: 'real', excludeReport: 0 });
  expect(readFileSync(legacyPath, 'utf8')).toBe('legacy-sentinel');
});

test('serializes writes, unrelated reads and close; expired lazy builders cannot execute', async () => {
  await initializeDatabase();
  const writerStarted = deferred();
  const finishWriter = deferred();
  const observed = [];
  let readAfterScope;
  const writer = withDatabaseTransaction(async (tx) => {
    const builder = tx.select().from(contactTable);
    readAfterScope = () => builder.execute();
    await tx.insert(contactTable).values({ id: 'one', contactName: 'One' });
    observed.push('wrote');
    writerStarted.resolve();
    await finishWriter.promise;
    observed.push('completed');
  });
  await writerStarted.promise;

  const reader = withDatabase(async (db) => {
    observed.push('reading');
    return db.select().from(contactTable);
  });
  const closing = closeDatabase();
  await expect(withDatabase(async (db) => db.select().from(contactTable))).rejects.toMatchObject({
    code: 'NOT_READY',
  });
  expect(observed).toEqual(['wrote']);
  finishWriter.resolve();

  await writer;
  await expect(reader).resolves.toEqual([expect.objectContaining({ id: 'one' })]);
  await closing;
  expect(observed).toEqual(['wrote', 'completed', 'reading']);
  await expect(readAfterScope?.()).rejects.toThrow();
});

test('rolls back after awaited callback failure and SQLite constraint failure', async () => {
  await initializeDatabase();
  const cause = new Error('synthetic callback failure');
  await expect(
    withDatabaseTransaction(async (tx) => {
      await tx.insert(contactTable).values({ id: 'one', contactName: 'One' });
      await Promise.resolve();
      throw cause;
    }),
  ).rejects.toMatchObject({ code: 'TRANSACTION_FAILED', cause });
  await expect(
    withDatabaseTransaction(async (tx) => {
      await tx.insert(contactTable).values({ id: 'one', contactName: 'One' });
      await tx.insert(contactTable).values({ id: 'one', contactName: 'Duplicate' });
    }),
  ).rejects.toMatchObject({ code: 'TRANSACTION_FAILED' });
  await expect(withDatabase(async (db) => db.select().from(contactTable))).resolves.toEqual([]);
  expect(mockOpen).toHaveBeenCalledTimes(1);
});

test.each(['COMMIT', 'ROLLBACK'])(
  'quarantines an uncertain %s without replaying work',
  async (failedSql) => {
    const identity = await initializeDatabase();
    const cause = new Error('synthetic callback error');
    beforeExecute = (statement) => {
      if (statement.toUpperCase() === failedSql) {
        throw new Error('synthetic transaction boundary error');
      }
    };
    const write = withDatabaseTransaction(async (tx) => {
      await tx.insert(contactTable).values({ id: 'one', contactName: 'One' });
      if (failedSql === 'ROLLBACK') {
        throw cause;
      }
    });
    const competing = withDatabase(async (db) => db.select().from(contactTable));
    await expect(write).rejects.toMatchObject({
      code: 'TRANSACTION_UNCERTAIN',
      ...(failedSql === 'ROLLBACK' ? { cause } : {}),
    });
    await expect(competing).rejects.toMatchObject({ code: 'NOT_READY' });
    beforeExecute = () => undefined;
    await expect(initializeDatabase()).resolves.toBe(identity);
    await expect(withDatabase(async (db) => db.select().from(contactTable))).resolves.toEqual([]);
  },
);

test('explicitly rejects synchronous nesting and blocks reopen after failed close', async () => {
  const identity = await initializeDatabase();
  await expect(
    withDatabase(() => withDatabaseTransaction(async (tx) => tx.select().from(contactTable))),
  ).rejects.toMatchObject({ code: 'INVALID_SCOPE' });

  beforeClose = () => {
    throw new Error('simulated close failure');
  };
  await expect(closeDatabase()).rejects.toMatchObject({ code: 'CLOSE_FAILED' });
  await expect(initializeDatabase()).rejects.toMatchObject({ code: 'CLOSE_FAILED' });
  await expect(withDatabase(async (db) => db.select().from(contactTable))).rejects.toMatchObject({
    code: 'NOT_READY',
  });
  beforeClose = () => undefined;
  await closeDatabase();
  await expect(initializeDatabase()).resolves.toBe(identity);
});

test('cleanup verifies file identity in-transaction and retains baseline tombstones/history', async () => {
  const identity = await initializeDatabase();
  await withDatabaseTransaction(async (tx) => {
    await tx.insert(contactTable).values({ id: 'active', contactName: 'Active' });
    await tx.insert(contactTable).values({ id: 'deleted', _status: 'deleted' });
    await tx.insert(syncQueueTable).values({ id: 'queue' });
  });
  await expect(clearDatabase('wrong-generation')).rejects.toMatchObject({ code: 'INVALID_SCOPE' });
  expect(await withDatabase(async (db) => db.select().from(contactTable))).toHaveLength(2);
  expect(await withDatabase(async (db) => db.select().from(syncQueueTable))).toHaveLength(1);
  await clearDatabase(identity);
  expect(await withDatabase(async (db) => db.select().from(contactTable))).toEqual([
    expect.objectContaining({ id: 'deleted' }),
  ]);
  expect(await withDatabase(async (db) => db.select().from(syncQueueTable))).toHaveLength(0);
  await closeDatabase();
  await expect(initializeDatabase()).resolves.toBe(identity);
});

test.each([
  ['missing', 'DROP TABLE "__drizzle_migrations"'],
  ['unknown/newer', 'UPDATE "__drizzle_migrations" SET "name" = \'29990101000000_unknown\''],
  [
    'duplicate',
    'INSERT INTO "__drizzle_migrations" (hash, created_at, name, applied_at) SELECT hash, created_at, name, applied_at FROM "__drizzle_migrations"',
  ],
  ['invalid generation', 'DELETE FROM "__moneykeeper_database_identity"'],
  ['missing business table', 'DROP TABLE "account"'],
])('fails closed on %s migration state', async (_, alterFixture) => {
  await initializeDatabase();
  await closeDatabase();
  const fixture = new DatabaseSync(join(directory, LOCAL_DATABASE_FILE));
  fixture.exec(alterFixture);
  fixture.close();

  await expect(initializeDatabase()).rejects.toMatchObject({ code: 'MIGRATION_FAILED' });
  await expect(withDatabase(async (db) => db.select().from(contactTable))).rejects.toMatchObject({
    code: 'NOT_READY',
  });
});

test('the official migrator rolls back failed DDL plus history, then accepts a corrected upgrade', async () => {
  const driver = open({ name: 'upgrade-fixture.sqlite' });
  const db = createDrizzleClient(driver);
  const identity = await runDatabaseMigrations(db);
  const tag = '20990101000000_fixture_upgrade';
  const upgradeSQL = 'CREATE TABLE fixture_upgrade (value TEXT);';
  await expect(
    runDatabaseMigrations(db, {
      ...migrations,
      [tag]: upgradeSQL + '\n--> statement-breakpoint\nINVALID SQL;',
    }),
  ).rejects.toThrow();
  expect(
    await db.get(sql`SELECT name FROM sqlite_schema WHERE name = 'fixture_upgrade'`),
  ).toBeUndefined();
  expect(
    await db.get(sql`SELECT name FROM __drizzle_migrations WHERE name = ${tag}`),
  ).toBeUndefined();
  await expect(runDatabaseMigrations(db, { ...migrations, [tag]: upgradeSQL })).resolves.toBe(
    identity,
  );
  expect(await db.get(sql`SELECT name FROM __drizzle_migrations WHERE name = ${tag}`)).toEqual({
    name: tag,
  });
  await driver.closeAsync();
});
