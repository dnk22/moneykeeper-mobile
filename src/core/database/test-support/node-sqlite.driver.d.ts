import type { DB } from '@op-engineering/op-sqlite';

export declare const createNodeSQLiteDriver: (
  fileName: string,
  beforeExecute?: (statement: string) => void,
  beforeClose?: () => void,
) => Pick<DB, 'execute' | 'executeRaw' | 'closeAsync'>;
