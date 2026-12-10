export enum SyncQueueAction {
  CREATE = 0,
  UPDATE = 1,
  DELETE = 2,
}

export type TSyncQueue = {
  recordId?: string;
  tableName: string;
  payload?: unknown;
  action?: SyncQueueAction;
};

export type SyncQueueRecord = {
  id: string;
  recordId: string;
  tableName: string;
  payload: string;
  action: number;
};
