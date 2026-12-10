import { and, asc, count, eq, like, ne, sql } from 'drizzle-orm';
import { withDatabase } from 'core/database/client/database.client';
import { contactTable } from 'core/database/schema/database.schema';
import { updatedSyncMetadata } from 'core/database/shared/database-compatibility';
import { createLocalRecordId } from 'core/database/shared/database.id';
import { sanitizeSearchPattern } from 'core/database/shared/database.search';

const active = sql`${contactTable._status} IS NOT 'deleted'`;

export async function queryAllContact(text = ' ') {
  try {
    return await withDatabase(async (db) =>
      db
        .select()
        .from(contactTable)
        .where(and(active, like(contactTable.contactName, `%${sanitizeSearchPattern(text)}%`)))
        .orderBy(asc(contactTable.contactName))
        .all(),
    );
  } catch (error) {
    return { success: false, error } as const;
  }
}

export async function queryCheckContactExist(text: string) {
  return withDatabase(async (db) =>
    db
      .select({ contactCount: count(contactTable.contactName) })
      .from(contactTable)
      .where(and(ne(contactTable._status, 'deleted'), eq(contactTable.contactName, text)))
      .all(),
  );
}

export async function queryAddNewContact(text: string) {
  const [result] = await queryCheckContactExist(text);
  if (!result?.contactCount) {
    await withDatabase(async (db) => {
      await db
        .insert(contactTable)
        .values({
          id: createLocalRecordId(),
          contactName: text.trim(),
        })
        .run();
    });
  }
  return { success: true };
}

export async function queryUpdateContact({ id, text }: { id: string; text: string }) {
  return withDatabase(async (db) => {
    const previous = await db
      .select()
      .from(contactTable)
      .where(and(active, eq(contactTable.id, id)))
      .get();
    if (!previous) throw new Error('Contact not found.');
    const patch = { contactName: text.trim() };
    await db
      .update(contactTable)
      .set({ ...patch, ...updatedSyncMetadata(previous, previous, patch, Object.keys(patch)) })
      .where(eq(contactTable.id, id))
      .run();
    return { success: true };
  });
}

export async function queryDeleteContact(id: string) {
  return withDatabase(async (db) => {
    const updated = await db
      .update(contactTable)
      .set({ _status: 'deleted' })
      .where(eq(contactTable.id, id))
      .returning({ id: contactTable.id })
      .get();
    if (!updated) throw new Error('Contact not found.');
    return { success: true };
  });
}
