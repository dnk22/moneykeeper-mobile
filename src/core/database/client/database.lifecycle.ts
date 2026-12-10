import {
  closeDatabaseDriver,
  openDatabaseDriver,
  type LocalDatabaseDriver,
} from '../drivers/op-sqlite.driver';
import { runDatabaseMigrations } from '../migrations/migration.runner';
import { isInvokingDatabaseWork } from '../operations/database.scope';
import { DatabaseError, normalizeDatabaseError } from '../shared/database.error';
import { createDrizzleClient, type DatabaseConnection } from './database.connection';

let connection: DatabaseConnection | undefined;
let quarantinedDriver: LocalDatabaseDriver | undefined;
let initialization: Promise<string> | undefined;
let closing: Promise<void> | undefined;
let connectionQueue = Promise.resolve();

const exclusive = <T>(work: () => Promise<T>): Promise<T> => {
  const result = connectionQueue.then(work);
  connectionQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
};

export const quarantineDatabaseDriver = async (driver: LocalDatabaseDriver): Promise<void> => {
  // A failed close must not leave a handle available or permit a new handle
  // to open concurrently on the same database file.
  connection = undefined;
  quarantinedDriver = driver;
  try {
    await closeDatabaseDriver(driver);
    quarantinedDriver = undefined;
  } catch {
    // Preserve the original operation failure; explicit close can retry.
  }
};

export const initializeDatabase = (): Promise<string> => {
  if (isInvokingDatabaseWork()) {
    return Promise.reject(new DatabaseError('INVALID_SCOPE', 'open'));
  }
  if (initialization) {
    return initialization;
  }

  const startup = exclusive(async () => {
    if (connection) {
      return connection.identity;
    }
    if (quarantinedDriver) {
      throw new DatabaseError('CLOSE_FAILED', 'open');
    }

    let driver: LocalDatabaseDriver;
    try {
      driver = openDatabaseDriver();
    } catch (error) {
      throw normalizeDatabaseError(error, 'OPEN_FAILED', 'open');
    }

    try {
      const admin = createDrizzleClient(driver);
      const identity = await runDatabaseMigrations(admin);
      connection = { driver, admin, identity };
      return identity;
    } catch (error) {
      await quarantineDatabaseDriver(driver);
      throw normalizeDatabaseError(error, 'MIGRATION_FAILED', 'migrate');
    }
  });

  initialization = startup;
  const clearInitialization = () => {
    if (initialization === startup) {
      initialization = undefined;
    }
  };
  void startup.then(clearInitialization, clearInitialization);
  return startup;
};

export const closeDatabase = (): Promise<void> => {
  if (isInvokingDatabaseWork()) {
    return Promise.reject(new DatabaseError('INVALID_SCOPE', 'close'));
  }
  // A later initialization request should enqueue after this close, not share
  // the startup promise for the connection about to be retired.
  initialization = undefined;
  const shutdown = exclusive(async () => {
    const driver = connection?.driver ?? quarantinedDriver;
    if (!driver) {
      return;
    }
    connection = undefined;
    quarantinedDriver = driver;
    try {
      await closeDatabaseDriver(driver);
      quarantinedDriver = undefined;
    } catch (error) {
      throw normalizeDatabaseError(error, 'CLOSE_FAILED', 'close');
    }
  });

  closing = shutdown;
  const clearClosing = () => {
    if (closing === shutdown) {
      closing = undefined;
    }
  };
  void shutdown.then(clearClosing, clearClosing);
  return shutdown;
};

export const withDatabaseConnection = <T>(
  work: (active: DatabaseConnection) => Promise<T>,
): Promise<T> => {
  if (isInvokingDatabaseWork()) {
    return Promise.reject(new DatabaseError('INVALID_SCOPE', 'query'));
  }
  if (closing || !connection) {
    return Promise.reject(new DatabaseError('NOT_READY', 'query'));
  }
  return exclusive(async () => {
    // An earlier operation could have retired the connection while this
    // request waited in the queue. Never reopen it implicitly to replay work.
    if (!connection) {
      throw new DatabaseError('NOT_READY', 'query');
    }
    return work(connection);
  });
};
