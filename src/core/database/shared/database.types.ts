import type { OPSQLiteDatabase } from 'drizzle-orm/op-sqlite';

// This deliberately does not expose raw handles, prepared queries retained by
// callers, or a nested transaction entry point.
export type DatabaseExecutor = Pick<
  OPSQLiteDatabase,
  'select' | 'insert' | 'update' | 'delete' | 'run' | 'all' | 'get' | 'values'
>;

export type DatabaseWork<T> = (executor: DatabaseExecutor) => Promise<T>;
