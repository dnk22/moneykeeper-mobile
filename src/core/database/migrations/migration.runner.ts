import { sql } from 'drizzle-orm';
import type { OPSQLiteDatabase } from 'drizzle-orm/op-sqlite';
import { migrate } from 'drizzle-orm/op-sqlite/migrator';
import { getTableConfig } from 'drizzle-orm/sqlite-core';

import { databaseIdentityTable } from '../schema/database-identity.schema';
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
import type { DatabaseExecutor } from '../shared/database.types';
import { migrations } from './generated/database.migrations';

const MIGRATIONS_TABLE = '__drizzle_migrations';
const GENERATION_PATTERN = /^[a-f0-9]{32}$/;
const MIGRATION_TAG = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})_[a-z0-9_]+$/;

type MigrationRecord = { id: unknown; name: unknown; created_at: unknown };

const CURRENT_TABLES = [
  databaseIdentityTable,
  accountTable,
  balanceTable,
  bankTable,
  categoryTable,
  contactTable,
  syncQueueTable,
  transactionTable,
];

const failMigration = (reason: string): never => {
  // Use controlled diagnostics, not SQL containing record values or paths.
  throw new DatabaseError('MIGRATION_FAILED', 'migrate', new Error(reason));
};

const migrationTimestamp = (tag: string): number => {
  const match = MIGRATION_TAG.exec(tag);
  if (!match) {
    return failMigration('Invalid bundled migration name.');
  }
  const timestamp = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
    Number(match[6]),
  );
  if (!Number.isSafeInteger(timestamp)) {
    return failMigration('Invalid bundled migration timestamp.');
  }
  return timestamp;
};

const verifySchema = async (db: OPSQLiteDatabase) => {
  // Read all owned table descriptors in one native call. A valid-looking
  // history must not unlock a file with missing/incompatible business tables.
  const ownedTables = CURRENT_TABLES.map((table) => getTableConfig(table));
  const expectedNames = sql.join(
    ownedTables.map((table) => sql`${table.name}`),
    sql`, `,
  );
  const columns = await db.all<{ tableName: string; columnName: string; type: string }>(sql`
    SELECT s.name AS tableName, c.name AS columnName, c.type AS type
    FROM sqlite_schema AS s
    JOIN pragma_table_info(s.name) AS c
    WHERE s.type = 'table' AND s.name IN (${expectedNames})
  `);

  for (const table of ownedTables) {
    const found = new Map(
      columns
        .filter((column) => column.tableName === table.name)
        .map((column) => [column.columnName, column.type.toLowerCase()]),
    );
    if (
      found.size !== table.columns.length ||
      table.columns.some((column) => found.get(column.name) !== column.getSQLType().toLowerCase())
    ) {
      failMigration('Applied schema does not match the bundled database schema.');
    }
  }
};

export const readDatabaseIdentity = async (
  db: Pick<DatabaseExecutor, 'select'>,
): Promise<string> => {
  const rows = await db.select().from(databaseIdentityTable).limit(2);
  const identity = rows[0];
  if (
    rows.length !== 1 ||
    identity?.id !== 1 ||
    typeof identity.generation !== 'string' ||
    !GENERATION_PATTERN.test(identity.generation)
  ) {
    return failMigration('Database generation is missing or invalid.');
  }
  return identity.generation;
};

export const runDatabaseMigrations = async (
  db: OPSQLiteDatabase,
  bundled: Record<string, string> = migrations,
): Promise<string> => {
  const expected = Object.keys(bundled)
    .sort()
    .map((name) => {
      if (typeof bundled[name] !== 'string' || bundled[name].trim() === '') {
        return failMigration('Bundled migration SQL is missing.');
      }
      return { name, createdAt: migrationTimestamp(name) };
    });
  if (expected.length === 0) {
    return failMigration('No bundled migrations were found.');
  }

  const verifyHistory = async () => {
    const tables = await db.all<{ name: string }>(sql`
      SELECT name FROM sqlite_schema WHERE type = 'table' AND substr(name, 1, 7) <> 'sqlite_'
    `);
    const history = tables.some((table) => table.name === MIGRATIONS_TABLE)
      ? await db.all<MigrationRecord>(sql`
          SELECT id, name, created_at FROM ${sql.identifier(MIGRATIONS_TABLE)} ORDER BY id
        `)
      : [];
    if (
      history.some(
        (entry, index) =>
          entry.id !== index + 1 ||
          entry.name !== expected[index]?.name ||
          entry.created_at !== expected[index]?.createdAt,
      )
    ) {
      return failMigration('Applied migrations do not match the bundled ordered prefix.');
    }
    if (history.length === 0 && tables.some((table) => table.name !== MIGRATIONS_TABLE)) {
      return failMigration('Migration history is missing for an existing schema.');
    }
    return history.length;
  };

  const applied = await verifyHistory();
  // Existing files must not be repaired by inventing a new generation ID.
  const oldIdentity = applied ? await readDatabaseIdentity(db) : undefined;
  if (applied < expected.length) {
    // RC uses applied names (empty bundled hashes) and writes DDL plus each
    // history insert atomically. The empty history table can survive failure.
    await migrate(db, { migrations: bundled });
  }
  if ((await verifyHistory()) !== expected.length) {
    return failMigration('Not all required migrations were applied.');
  }

  await verifySchema(db);
  const identity = await readDatabaseIdentity(db);
  if (oldIdentity !== undefined && identity !== oldIdentity) {
    return failMigration('A migration changed the existing database generation.');
  }
  return identity;
};
