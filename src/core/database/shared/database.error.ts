export type DatabaseErrorCode =
  | 'NOT_READY'
  | 'OPEN_FAILED'
  | 'MIGRATION_FAILED'
  | 'QUERY_FAILED'
  | 'TRANSACTION_FAILED'
  | 'TRANSACTION_UNCERTAIN'
  | 'CLOSE_FAILED'
  | 'SCOPE_EXPIRED'
  | 'INVALID_SCOPE';

type DatabaseOperation = 'open' | 'migrate' | 'query' | 'transaction' | 'clear' | 'close';

const messages: Record<DatabaseErrorCode, string> = {
  NOT_READY: 'Local database is not ready.',
  OPEN_FAILED: 'Local database could not be opened.',
  MIGRATION_FAILED: 'Local database schema could not be verified.',
  QUERY_FAILED: 'Local database operation failed.',
  TRANSACTION_FAILED: 'Local database transaction did not complete.',
  TRANSACTION_UNCERTAIN: 'Local database transaction outcome could not be verified.',
  CLOSE_FAILED: 'Local database could not be closed.',
  SCOPE_EXPIRED: 'Local database access scope has ended.',
  INVALID_SCOPE: 'Local database access scope is invalid.',
};

export class DatabaseError extends Error {
  constructor(
    readonly code: DatabaseErrorCode,
    readonly operation: DatabaseOperation,
    cause?: unknown,
  ) {
    super(messages[code], { cause });
    this.name = 'DatabaseError';
  }
}

export const normalizeDatabaseError = (
  error: unknown,
  code: DatabaseErrorCode,
  operation: DatabaseOperation,
): DatabaseError =>
  error instanceof DatabaseError ? error : new DatabaseError(code, operation, error);
