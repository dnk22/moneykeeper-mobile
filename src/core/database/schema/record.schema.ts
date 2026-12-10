import { sql } from 'drizzle-orm';
import { customType, text } from 'drizzle-orm/sqlite-core';

// The old untyped numeric columns had SQLite BLOB (NONE) affinity. A typed
// numeric JS contract over this affinity keeps SQLite's integral/real storage
// and aggregate behavior, without coercing the representation of amounts.
export const legacyNumber = customType<{ data: number; driverData: number }>({
  dataType: () => 'blob',
});

// Kit recognizes the raw numeric default before its binary-default serializer.
export const requiredLegacyNumber = () =>
  legacyNumber()
    .notNull()
    .default(sql`0`);

export type RecordStatus = 'created' | 'updated' | 'deleted' | 'synced';

export const recordMetadata = () => ({
  id: text().notNull().primaryKey(),
  _changed: text().notNull().default(''),
  _status: text().$type<RecordStatus>().notNull().default('created'),
});
