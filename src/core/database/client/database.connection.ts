import { drizzle, type OPSQLiteDatabase } from 'drizzle-orm/op-sqlite';

import type { LocalDatabaseDriver } from '../drivers/op-sqlite.driver';
import { DRIZZLE_CLIENT_CONFIG } from './database.config';

export type DatabaseConnection = {
  driver: LocalDatabaseDriver;
  admin: OPSQLiteDatabase;
  identity: string;
};

export const createDrizzleClient = (driver: LocalDatabaseDriver): OPSQLiteDatabase =>
  drizzle(driver, DRIZZLE_CLIENT_CONFIG);
