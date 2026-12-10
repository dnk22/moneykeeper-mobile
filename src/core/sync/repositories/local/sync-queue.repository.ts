import { and, eq, sql } from 'drizzle-orm';
import { withDatabase, withDatabaseTransaction } from 'core/database/client/database.client';
import { syncQueueTable } from 'core/database/schema/database.schema';
import { createLocalRecordId } from 'core/database/shared/database.id';
import { updatedSyncMetadata } from 'core/database/shared/database-compatibility';
import type { SyncQueueRecord, TSyncQueue } from '../../sync-queue.types';

const active = sql`${syncQueueTable._status} IS NOT 'deleted'`;
const itemFields = {
  id: syncQueueTable.id,
  recordId: syncQueueTable.recordId,
  tableName: syncQueueTable.tableName,
  payload: syncQueueTable.payload,
  action: syncQueueTable.action,
};

async function updateSyncQueueItem(itemData: TSyncQueue): Promise<SyncQueueRecord> {
  // A missing payload used to be written through a required string field as ''.
  const payload = JSON.stringify(itemData.payload) ?? '';
  const patch: { tableName: string; payload: string; recordId?: string; action?: number } = {
    tableName: itemData.tableName,
    payload,
  };
  if ('recordId' in itemData)
    patch.recordId = typeof itemData.recordId === 'string' ? itemData.recordId : '';
  if ('action' in itemData)
    patch.action = typeof itemData.action === 'number' ? itemData.action : 0;

  return withDatabaseTransaction(async (db) => {
    const existing = await db
      .select()
      .from(syncQueueTable)
      .where(
        and(
          active,
          eq(syncQueueTable.tableName, itemData.tableName),
          itemData.recordId ? eq(syncQueueTable.recordId, itemData.recordId) : undefined,
        ),
      )
      .limit(1)
      .get();

    if (existing) {
      await db
        .update(syncQueueTable)
        .set({
          ...patch,
          ...updatedSyncMetadata(
            existing,
            existing,
            patch,
            Object.keys(itemData).concat('payload'),
          ),
        })
        .where(eq(syncQueueTable.id, existing.id))
        .run();
      return {
        id: existing.id,
        recordId: patch.recordId ?? existing.recordId,
        tableName: patch.tableName,
        payload,
        action: patch.action ?? existing.action,
      };
    }

    const entry: SyncQueueRecord = {
      id: createLocalRecordId(),
      recordId: patch.recordId ?? '',
      tableName: patch.tableName,
      payload,
      action: patch.action ?? 0,
    };
    // The old model did not declare createdAt/updatedAt decorators.
    await db
      .insert(syncQueueTable)
      .values({ ...entry, created_at: 0, updated_at: 0 })
      .run();
    return entry;
  });
}

async function removeSyncQueueItem(itemId: string): Promise<void> {
  await withDatabase(async (db) => {
    const removed = await db
      .delete(syncQueueTable)
      .where(eq(syncQueueTable.id, itemId))
      .returning({ id: syncQueueTable.id })
      .get();
    if (!removed) throw new Error('Sync queue item not found.');
  });
}

async function getSyncQueueItemById(itemId: string): Promise<SyncQueueRecord | null> {
  try {
    return await withDatabase(
      async (db) =>
        (await db
          .select(itemFields)
          .from(syncQueueTable)
          .where(eq(syncQueueTable.id, itemId))
          .get()) ?? null,
    );
  } catch {
    // Existing lookup contract returns null on failure as well as absence.
    return null;
  }
}

async function clearAllSyncQueueItems(): Promise<void> {
  await withDatabase(async (db) => {
    await db.delete(syncQueueTable).where(active).run();
  });
}

export const syncQueueLocalQuery = {
  updateSyncQueueItem,
  removeSyncQueueItem,
  getSyncQueueItemById,
  clearAllSyncQueueItems,
};
