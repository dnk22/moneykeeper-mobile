import type { SQL } from 'drizzle-orm';
import { SQLiteDialect } from 'drizzle-orm/sqlite-core';
import {
  queryGetPaymentDueCreditCardByAccountId,
  queryGetSummaryAccountById,
} from '../repositories/local';

const mockAll = jest.fn<Promise<unknown>, [SQL]>();
const dialect = new SQLiteDialect({ useJitMappers: false });

jest.mock('core/database/client/database.client', () => ({
  withDatabase: (read: (db: { all: typeof mockAll }) => Promise<unknown>) => read({ all: mockAll }),
}));

beforeEach(() => mockAll.mockReset());

it('binds each account reference without changing the empty aggregate row', async () => {
  const accountId = "Synthetic account O'Connor_%";
  const empty = { totalIncome: null, totalExpense: null };
  mockAll.mockResolvedValueOnce([empty]);

  await expect(queryGetSummaryAccountById({ accountId })).resolves.toEqual(empty);

  const query = dialect.sqlToQuery(mockAll.mock.calls[0][0]);
  expect(query.sql).not.toContain(accountId);
  expect(query.params).toEqual([accountId, accountId, accountId, accountId]);
});

it('binds payment due UTC bounds and keeps the signed amount', async () => {
  const accountId = 'synthetic-card';
  const startDate = new Date('2026-12-05T11:30:00.000Z');
  const endDate = new Date('2026-12-06T08:30:00.000Z');
  mockAll.mockResolvedValueOnce([{ totalExpense: -8.125 }]);

  await expect(
    queryGetPaymentDueCreditCardByAccountId({ accountId, startDate, endDate }),
  ).resolves.toBe(-8.125);

  const query = dialect.sqlToQuery(mockAll.mock.calls[0][0]);
  expect(query.params).toEqual([
    accountId,
    accountId,
    accountId,
    Date.UTC(2026, 11, 5),
    Date.UTC(2026, 11, 7) - 1,
  ]);
});

it('rejects an invalid date instead of binding it as an empty SQL range', async () => {
  await expect(
    queryGetPaymentDueCreditCardByAccountId({
      accountId: 'synthetic-card',
      startDate: new Date('invalid'),
      endDate: new Date('2026-12-06'),
    }),
  ).rejects.toThrow('Invalid report date range');
  expect(mockAll).not.toHaveBeenCalled();
});
