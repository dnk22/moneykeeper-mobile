// Do not reuse the legacy personalExpense path, including its sidecar files.
export const LOCAL_DATABASE_FILE = 'moneykeeper-local.sqlite';

export const DRIZZLE_CLIENT_CONFIG = {
  logger: false,
  paramsInErrors: false,
  jit: false,
} as const;
