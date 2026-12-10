import { open, type DB } from '@op-engineering/op-sqlite';

import { LOCAL_DATABASE_FILE } from '../client/database.config';

export type LocalDatabaseDriver = DB;

export const openDatabaseDriver = (): LocalDatabaseDriver => open({ name: LOCAL_DATABASE_FILE });

export const closeDatabaseDriver = (driver: LocalDatabaseDriver): Promise<void> =>
  driver.closeAsync();

type TrackStatement = <T>(execute: () => Promise<T>) => Promise<T>;

export const scopeDatabaseDriver = (
  driver: LocalDatabaseDriver,
  trackStatement: TrackStatement,
): LocalDatabaseDriver => ({
  // OP's public open() result is a plain enhanced object; its private native
  // HostObject is not spread. The pinned Drizzle adapter executes through
  // execute and executeRaw; both paths must carry the active-scope check.
  ...driver,
  execute: (sql, params) => trackStatement(() => driver.execute(sql, params)),
  executeRaw: (sql, params) => trackStatement(() => driver.executeRaw(sql, params)),
});
