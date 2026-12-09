import { TRANSACTION_CATEGORY } from 'core/database/constants';
import { SyncQueueAction } from 'core/database/models/syncQueue.model';
import { syncQueueLocalQuery } from 'core/sync/repositories/local/sync-queue.repository';
import { categoriesLocalQuery } from '../repositories/local/category.repository';
import { categoriesFb } from '../repositories/remote/category.repository';

export const updateTransactionCategory = async ({ category }: { category: any }) => {
  try {
    if (category?.id) {
      const id = category.id;
      delete category.id; // Remove id from category to avoid conflicts
      await categoriesLocalQuery.updateCategory({ id, category });

      // sync to firebase
      categoriesFb.updateCategory({ category }).catch(async () => {
        await syncQueueLocalQuery.updateSyncQueueItem({
          recordId: id,
          tableName: TRANSACTION_CATEGORY,
          payload: category,
          action: SyncQueueAction.UPDATE,
        });
      });
    } else {
      const newCategory = await categoriesLocalQuery.addCategory(category);
      // sync to firebase
      categoriesFb.addNewCategory({ category: newCategory }).catch(async () => {
        await syncQueueLocalQuery.updateSyncQueueItem({
          recordId: newCategory.id,
          tableName: TRANSACTION_CATEGORY,
          payload: newCategory,
          action: SyncQueueAction.CREATE,
        });
      });
    }
  } catch (error) {
    return { status: false, errorMessage: 'fail' };
  }
};

/** delete */
export const deleteCategoryById = async (id: string) => {
  try {
    // delete from local database
    await categoriesLocalQuery.deleteCategoryById(id);

    // sync to firebase
    categoriesFb.deleteCategoryById(id).catch(async () => {
      await syncQueueLocalQuery.updateSyncQueueItem({
        recordId: id,
        tableName: TRANSACTION_CATEGORY,
        payload: { id },
        action: SyncQueueAction.DELETE,
      });
    });
  } catch (error) {
    return { status: false, errorMessage: 'fail' };
  }
};
