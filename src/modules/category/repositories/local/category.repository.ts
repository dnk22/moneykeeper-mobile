import { and, desc, eq, inArray, isNotNull, isNull, ne, notInArray, sql } from 'drizzle-orm';
import { withDatabase, withDatabaseTransaction } from 'core/database/client/database.client';
import { categoryTable } from 'core/database/schema/database.schema';
import {
  columnBoolean,
  columnNumber,
  columnText,
  updatedSyncMetadata,
} from 'core/database/shared/database-compatibility';
import { createLocalRecordId } from 'core/database/shared/database.id';
import type { TTransactionsCategory } from '../../types/category.types';
import {
  TRANSACTION_CATEGORY_TYPE,
  TRANSACTION_LEND_BORROW_NAME,
} from '../../constants/category.constants';

const debtCategoryNames = Object.values(TRANSACTION_LEND_BORROW_NAME);
const active = sql`${categoryTable._status} IS NOT 'deleted'`;

type CategoryRecord = typeof categoryTable.$inferSelect;
type CategoryInput = Partial<TTransactionsCategory>;
type CategoryFields = Pick<
  CategoryRecord,
  | 'categoryName'
  | 'categoryType'
  | 'dictionaryKey'
  | 'parentId'
  | 'description'
  | 'icon'
  | 'isSystem'
  | 'useCount'
  | 'sortOrder'
  | 'lastUseAt'
>;

function categoryPatch(input: CategoryInput): Partial<CategoryFields> {
  const patch: Partial<CategoryFields> = {};
  // Explicitly map fields the old model actually persisted; decorators trimmed the two text fields.
  for (const [name, value] of Object.entries(input)) {
    switch (name) {
      case 'categoryName':
        patch[name] = columnText(value, true) ?? '';
        break;
      case 'categoryType':
      case 'dictionaryKey':
        patch[name] = columnNumber(value) ?? 0;
        break;
      case 'parentId':
      case 'icon':
        patch[name] = columnText(value);
        break;
      case 'description':
        patch[name] = columnText(value, true);
        break;
      case 'isSystem':
        patch[name] = columnBoolean(value);
        break;
      case 'useCount':
      case 'sortOrder':
      case 'lastUseAt':
        patch[name] = columnNumber(value);
        break;
    }
  }

  return patch;
}

function categoryValues(
  id: string,
  patch: Partial<CategoryFields>,
): typeof categoryTable.$inferInsert {
  return { id, categoryName: '', categoryType: 0, dictionaryKey: 0, ...patch };
}

function asRawCategory<T extends { isSystem: boolean | null }>(row: T) {
  const isSystem: 0 | 1 | null = row.isSystem === null ? null : row.isSystem ? 1 : 0;
  return { ...row, isSystem };
}

async function getLendBorrowData() {
  try {
    return await withDatabase(async (db) => {
      const rows = await db
        .select()
        .from(categoryTable)
        .where(and(active, inArray(categoryTable.categoryName, debtCategoryNames)))
        .all();
      return rows.map(asRawCategory);
    });
  } catch {
    throw new Error('Failed to get lend/borrow categories');
  }
}

async function getExpenseIncome({ type }: { type: TRANSACTION_CATEGORY_TYPE }) {
  try {
    return await withDatabase(async (db) => {
      const rows = await db
        .select({
          id: categoryTable.id,
          categoryName: categoryTable.categoryName,
          categoryType: categoryTable.categoryType,
          parentId: categoryTable.parentId,
          dictionaryKey: categoryTable.dictionaryKey,
          icon: categoryTable.icon,
          isSystem: categoryTable.isSystem,
          sortOrder: categoryTable.sortOrder,
        })
        .from(categoryTable)
        .where(
          and(
            ne(categoryTable._status, 'deleted'),
            eq(categoryTable.categoryType, type),
            notInArray(categoryTable.categoryName, debtCategoryNames),
          ),
        )
        .all();
      return rows.map(asRawCategory);
    });
  } catch {
    throw new Error('Failed to get expense/income categories');
  }
}

async function getCategoryById(id: string) {
  try {
    return await withDatabase(async (db) => {
      const row = await db
        .select()
        .from(categoryTable)
        .where(and(eq(categoryTable.id, id), ne(categoryTable._status, 'deleted')))
        .get();
      const missing: { id?: never } = {};
      return row ? asRawCategory(row) : missing;
    });
  } catch {
    // This query historically distinguishes an absent row ({}) from a failed lookup (null).
    return null;
  }
}

async function getParentCategoryList(type: TRANSACTION_CATEGORY_TYPE) {
  return withDatabase(async (db) => {
    const rows = await db
      .select()
      .from(categoryTable)
      .where(
        and(
          active,
          isNull(categoryTable.parentId),
          eq(categoryTable.categoryType, type),
          // Preserve the old bound values, which included literal quotes in this query only.
          notInArray(
            categoryTable.categoryName,
            debtCategoryNames.map((name) => `"${name}"`),
          ),
        ),
      )
      .all();
    return rows.map(asRawCategory);
  });
}

async function getMostUsedOrRecentCategories({
  categoryType,
  column,
}: {
  categoryType: TRANSACTION_CATEGORY_TYPE;
  column: 'lastUseAt' | 'useCount';
}) {
  const recent = column === 'lastUseAt';
  const ordering = recent ? categoryTable.lastUseAt : categoryTable.useCount;
  try {
    return await withDatabase(async (db) =>
      db
        .select()
        .from(categoryTable)
        .where(
          and(
            active,
            eq(categoryTable.categoryType, categoryType),
            recent ? isNotNull(categoryTable.lastUseAt) : sql`${categoryTable.useCount} IS NOT 0`,
            notInArray(categoryTable.categoryName, debtCategoryNames),
          ),
        )
        .orderBy(desc(ordering))
        .limit(10)
        .all(),
    );
  } catch {
    throw new Error('Failed to get most used categories');
  }
}

async function addCategory(category: CategoryInput) {
  try {
    return await withDatabase(async (db) => {
      const row = await db
        .insert(categoryTable)
        .values(categoryValues(createLocalRecordId(), categoryPatch(category)))
        .returning()
        .get();
      if (!row) throw new Error('Category insert did not return a record.');
      // Creation historically returned the model payload (including boolean/null and sync metadata).
      return row;
    });
  } catch {
    throw new Error('Failed to add category');
  }
}

async function updateCategory({ id, category }: { id: string; category: CategoryInput }) {
  const patch = categoryPatch(category);
  try {
    await withDatabase(async (db) => {
      const previous = await db
        .select()
        .from(categoryTable)
        .where(and(active, eq(categoryTable.id, id)))
        .get();
      if (!previous) throw new Error('Category not found.');
      await db
        .update(categoryTable)
        .set({ ...patch, ...updatedSyncMetadata(previous, previous, patch, Object.keys(patch)) })
        .where(eq(categoryTable.id, id))
        .run();
    });
  } catch {
    throw new Error('Failed to update category');
  }
}

async function updateCategoryUseCount(id: string) {
  const lastUseAt = Date.now();
  try {
    return await withDatabase(async (db) => {
      const previous = await db
        .select()
        .from(categoryTable)
        .where(and(active, eq(categoryTable.id, id)))
        .get();
      if (!previous) throw new Error('Category not found.');
      const patch = { useCount: (previous.useCount ?? 0) + 1, lastUseAt };
      const metadata = updatedSyncMetadata(previous, previous, patch, ['useCount', 'lastUseAt']);
      await db
        .update(categoryTable)
        .set({ ...patch, ...metadata })
        .where(eq(categoryTable.id, id))
        .run();
      return { ...previous, ...patch, ...metadata };
    });
  } catch {
    throw new Error('Failed to update category use count');
  }
}

async function deleteCategoryById(id: string): Promise<void> {
  await withDatabase(async (db) => {
    const parent = await db
      .select({ id: categoryTable.id })
      .from(categoryTable)
      .where(eq(categoryTable.id, id))
      .get();
    if (!parent) throw new Error('Category not found.');
    await db
      .update(categoryTable)
      .set({ _status: 'deleted' })
      .where(and(active, eq(categoryTable.parentId, id)))
      .run();
    await db
      .update(categoryTable)
      .set({ _status: 'deleted' })
      .where(eq(categoryTable.id, id))
      .run();
  });
}

export async function upsertInitialCategories(
  items: readonly TTransactionsCategory[],
  assertActive: () => void,
) {
  if (!items.length) return;
  await withDatabaseTransaction(async (db) => {
    const seen = new Set<string>();
    for (const item of items) {
      assertActive();
      if (seen.has(item.id)) throw new Error('Duplicate category ID in initialization data.');
      seen.add(item.id);
      const previous = await db
        .select()
        .from(categoryTable)
        .where(eq(categoryTable.id, item.id))
        .get();
      const patch = categoryPatch(item);
      if (!previous) {
        await db.insert(categoryTable).values(categoryValues(item.id, patch)).run();
      } else {
        if (previous._status === 'deleted' && Object.keys(patch).length) {
          throw new Error('Cannot initialize a deleted category.');
        }
        await db
          .update(categoryTable)
          .set({ ...patch, ...updatedSyncMetadata(previous, previous, patch, Object.keys(patch)) })
          .where(eq(categoryTable.id, item.id))
          .run();
      }
    }
    assertActive();
  });
}

export const categoriesLocalQuery = {
  getLendBorrowData,
  getExpenseIncome,
  getCategoryById,
  getParentCategoryList,
  getMostUsedOrRecentCategories,
  addCategory,
  updateCategory,
  updateCategoryUseCount,
  deleteCategoryById,
};
