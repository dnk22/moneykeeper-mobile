import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// Technical metadata, not a schema version table or a cached user identity.
export const databaseIdentityTable = sqliteTable('__moneykeeper_database_identity', {
  id: integer().primaryKey(),
  generation: text().notNull(),
});
