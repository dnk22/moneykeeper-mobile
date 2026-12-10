import { createDrizzleClient } from '../client/database.connection';
import { scopeDatabaseDriver, type LocalDatabaseDriver } from '../drivers/op-sqlite.driver';
import { DatabaseError } from '../shared/database.error';
import type { DatabaseExecutor, DatabaseWork } from '../shared/database.types';

let invokingCallback = false;

export const isInvokingDatabaseWork = () => invokingCallback;

export const runScopedDatabaseWork = async <T>(
  driver: LocalDatabaseDriver,
  work: DatabaseWork<T>,
): Promise<T> => {
  let active = true;
  const pending = new Set<Promise<unknown>>();
  let statementTail = Promise.resolve();
  let failedStatement: { error: unknown } | undefined;

  const scopedDriver = scopeDatabaseDriver(driver, <R>(execute: () => Promise<R>) => {
    if (!active) {
      return Promise.reject(new DatabaseError('SCOPE_EXPIRED', 'query'));
    }

    // Even Promise.all inside one scope cannot dispatch native work out of
    // invocation order. A failed statement does not stall the queue.
    const result = statementTail.then(execute);
    pending.add(result);
    const settle = () => {
      pending.delete(result);
    };
    statementTail = result.then(settle, (error) => {
      failedStatement ??= { error };
      settle();
    });
    return result;
  });

  const db = createDrizzleClient(scopedDriver);
  const executor: DatabaseExecutor = {
    select: db.select.bind(db),
    insert: db.insert.bind(db),
    update: db.update.bind(db),
    delete: db.delete.bind(db),
    run: db.run.bind(db),
    all: db.all.bind(db),
    get: db.get.bind(db),
    values: db.values.bind(db),
  };

  try {
    let result: Promise<T>;
    invokingCallback = true;
    try {
      result = work(executor);
    } finally {
      invokingCallback = false;
    }
    const value = await result;
    if (pending.size > 0) {
      throw new DatabaseError('INVALID_SCOPE', 'query');
    }
    if (failedStatement) {
      throw failedStatement.error;
    }
    return value;
  } finally {
    active = false;
    // Do not let queued/in-flight SQL escape this scope's transaction or touch
    // a subsequently closed connection, even if a caller forgets an await.
    await statementTail;
  }
};
