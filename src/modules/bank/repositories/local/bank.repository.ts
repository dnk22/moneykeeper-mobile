import { and, count, eq, like, or, sql } from 'drizzle-orm';
import { withDatabase, withDatabaseTransaction } from 'core/database/client/database.client';
import { bankTable } from 'core/database/schema/database.schema';
import {
  columnBoolean,
  columnText,
  updatedSyncMetadata,
} from 'core/database/shared/database-compatibility';
import { sanitizeSearchPattern } from 'core/database/shared/database.search';
import { BANK_TYPE } from '../../constants/bank.constants';
import type { TBank } from '../../types/bank.types';

const active = sql`${bankTable._status} IS NOT 'deleted'`;
type BankRecord = typeof bankTable.$inferSelect;
type BankFields = Pick<
  BankRecord,
  'bankCode' | 'bankName' | 'shortName' | 'icon' | 'isSystem' | 'type'
>;

async function getAllBanks({
  type = BANK_TYPE.BANK,
  text = '',
}: {
  type?: BANK_TYPE;
  text?: string;
}): Promise<TBank[]> {
  return withDatabase(async (db) => {
    const typedFilter = eq(bankTable.type, type.toString());
    const pattern = `${sanitizeSearchPattern(text)}%`;
    // BANK is 0. An empty BANK request previously returned every type, with no type predicate.
    const filter =
      !type && !text
        ? active
        : and(
            active,
            typedFilter,
            text.trim()
              ? or(
                  like(bankTable.shortName, pattern),
                  like(bankTable.bankCode, pattern),
                  like(bankTable.bankName, pattern),
                )
              : undefined,
          );
    const rows = await db.select().from(bankTable).where(filter).all();
    return rows.map((row) => ({ ...row, isSystem: row.isSystem ? 1 : 0 }));
  });
}

async function isBankDataExist() {
  try {
    return await withDatabase(async (db) => {
      const result = await db.select({ count: count() }).from(bankTable).where(active).get();
      return result?.count;
    });
  } catch {
    return undefined;
  }
}

async function getBankById(id: string) {
  return withDatabase(async (db) => {
    const row = await db.select().from(bankTable).where(eq(bankTable.id, id)).get();
    if (!row) throw new Error('Bank not found.');
    return row;
  });
}

function bankPatch(input: TBank): Partial<BankFields> {
  const patch: Partial<BankFields> = {};
  for (const [name, value] of Object.entries(input)) {
    switch (name) {
      case 'bankCode':
      case 'shortName':
      case 'icon':
      case 'type':
        patch[name] = columnText(value) ?? '';
        break;
      case 'bankName':
        patch[name] = columnText(value, true) ?? '';
        break;
      case 'isSystem':
        patch[name] = columnBoolean(value) ?? false;
        break;
    }
  }
  return patch;
}

export async function upsertInitialBanks(items: readonly TBank[], assertActive: () => void) {
  if (!items.length) return;
  await withDatabaseTransaction(async (db) => {
    const seen = new Set<string>();
    for (const item of items) {
      assertActive();
      if (seen.has(item.id)) throw new Error('Duplicate bank ID in initialization data.');
      seen.add(item.id);
      const previous = await db.select().from(bankTable).where(eq(bankTable.id, item.id)).get();
      const patch = bankPatch(item);
      if (!previous) {
        await db
          .insert(bankTable)
          .values({
            id: item.id,
            bankCode: '',
            bankName: '',
            shortName: '',
            icon: '',
            isSystem: false,
            type: '',
            ...patch,
          })
          .run();
      } else {
        if (previous._status === 'deleted' && Object.keys(patch).length) {
          throw new Error('Cannot initialize a deleted bank.');
        }
        await db
          .update(bankTable)
          .set({ ...patch, ...updatedSyncMetadata(previous, previous, patch, Object.keys(patch)) })
          .where(eq(bankTable.id, item.id))
          .run();
      }
    }
    assertActive();
  });
}

export const banksLocalQuery = { getAllBanks, isBankDataExist, getBankById };
