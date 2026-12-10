import { getExpenseIncomeInRangeDate } from '../repositories/local';
import { reportLocalQuery } from '../repositories/local/report.repository';

const mockQuery = jest.fn();

jest.mock('@nozbe/watermelondb', () => ({
  Q: { unsafeSqlQuery: (sql: string) => sql },
}));

jest.mock('core/database/index', () => {
  const get = () => ({ query: (sql: string) => mockQuery(sql) });
  return {
    database: {
      collections: { get },
      get,
      read: (run: () => Promise<unknown>) => run(),
    },
  };
});

const readers: Array<[string, (range: string) => Promise<unknown>]> = [
  ['functional query', getExpenseIncomeInRangeDate],
  ['repository', (range) => reportLocalQuery.getExpenseIncomeInRangeDate(range)],
];

describe('Dashboard income and expense exclusions', () => {
  beforeEach(() => {
    mockQuery.mockReset();
    mockQuery.mockReturnValue({ unsafeFetchRaw: async () => [] });
  });

  it.each(readers)(
    '%s filters excluded transactions from totals and category breakdown',
    async (_source, read) => {
      await read('month');

      expect(mockQuery).toHaveBeenCalledTimes(2);
      expect(mockQuery.mock.calls[0][0]).toMatch(/(?:AND|OR)\s+excludeReport\s*=\s*0/);
      expect(mockQuery.mock.calls[1][0]).toMatch(/(?:AND|OR)\s+t\.excludeReport\s*=\s*0/);
    },
  );

  it.each(readers)(
    '%s includes legacy NULL flags without bypassing the other filters',
    async (_source, read) => {
      await read('month');

      expect(mockQuery.mock.calls[0][0]).toMatch(
        /AND\s+\(excludeReport\s+IS\s+NULL\s+OR\s+excludeReport\s*=\s*0\)/,
      );
      expect(mockQuery.mock.calls[1][0]).toMatch(
        /AND\s+\(t\.excludeReport\s+IS\s+NULL\s+OR\s+t\.excludeReport\s*=\s*0\)/,
      );
    },
  );
});
