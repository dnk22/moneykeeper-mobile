import type { SQL } from 'drizzle-orm';
import { SQLiteDialect } from 'drizzle-orm/sqlite-core';
import { getExpenseIncomeInRangeDate } from '../repositories/local';
import { reportLocalQuery } from '../repositories/local/report.repository';

const mockAll = jest.fn<Promise<unknown>, [SQL]>();
const dialect = new SQLiteDialect({ useJitMappers: false });

jest.mock('core/database/client/database.client', () => ({
  withDatabase: (read: (db: { all: typeof mockAll }) => Promise<unknown>) => read({ all: mockAll }),
}));

const readers: Array<[string, (range: string) => Promise<unknown>]> = [
  ['functional query', getExpenseIncomeInRangeDate],
  ['repository', (range) => reportLocalQuery.getExpenseIncomeInRangeDate(range)],
];

describe('Dashboard income and expense exclusions', () => {
  beforeEach(() => {
    mockAll.mockReset();
    mockAll.mockResolvedValue([]);
  });

  it.each(readers)(
    '%s filters explicitly excluded transactions from both projections',
    async (_source, read) => {
      await read('month');

      expect(mockAll).toHaveBeenCalledTimes(2);
      const [{ sql: totals }, { sql: groups }] = mockAll.mock.calls.map(([sql]) =>
        dialect.sqlToQuery(sql),
      );
      expect(totals).toMatch(/(?:AND|OR)\s+excludeReport\s*=\s*0/);
      expect(groups).toMatch(/(?:AND|OR)\s+t\.excludeReport\s*=\s*0/);
    },
  );

  it.each(readers)(
    '%s includes legacy NULL flags without bypassing the other filters',
    async (_source, read) => {
      await read('month');

      const [{ sql: totals }, { sql: groups }] = mockAll.mock.calls.map(([sql]) =>
        dialect.sqlToQuery(sql),
      );
      expect(totals).toMatch(/AND\s+\(excludeReport\s+IS\s+NULL\s+OR\s+excludeReport\s*=\s*0\)/);
      expect(groups).toMatch(
        /AND\s+\(t\.excludeReport\s+IS\s+NULL\s+OR\s+t\.excludeReport\s*=\s*0\)/,
      );
      expect(totals).toMatch(/recordAt BETWEEN \? AND \?/);
      expect(groups).toMatch(/recordAt BETWEEN \? AND \?/);
    },
  );
});
