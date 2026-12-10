import type { SQL } from 'drizzle-orm';
import { SQLiteDialect } from 'drizzle-orm/sqlite-core';
import {
  TRANSACTION_CATEGORY_TYPE,
  TRANSACTION_LEND_BORROW_NAME,
} from 'modules/category/constants';
import { queryGetDebtLoanDetailByPerson } from '../repositories/local/report.query';
import { reportLocalQuery } from '../repositories/local/report.repository';

const mockAll = jest.fn<Promise<unknown>, [SQL]>();
const dialect = new SQLiteDialect({ useJitMappers: false });

jest.mock('core/database/client/database.client', () => ({
  withDatabase: (read: (db: { all: typeof mockAll }) => Promise<unknown>) => read({ all: mockAll }),
}));

const paths = [
  { label: 'query', fetch: queryGetDebtLoanDetailByPerson },
  {
    label: 'repository',
    fetch: reportLocalQuery.queryGetDebtLoanDetailByPerson.bind(reportLocalQuery),
  },
];

beforeEach(() => mockAll.mockReset());

it.each(paths)(
  'binds an apostrophe and wildcard characters literally in the $label path',
  async ({ fetch }) => {
    const relatedPerson = "O'Connor_%";
    const details = [{ id: 'fixture-debt', amount: -20 }];
    mockAll.mockResolvedValueOnce(details);

    await expect(
      fetch({ relatedPerson, type: TRANSACTION_CATEGORY_TYPE.EXPENSE }),
    ).resolves.toEqual(details);

    expect(mockAll).toHaveBeenCalledTimes(1);
    const query = dialect.sqlToQuery(mockAll.mock.calls[0][0]);
    expect(query.sql).toContain('trans.relatedPerson = ?');
    expect(query.sql).not.toContain(relatedPerson);
    expect(query.params).toEqual([
      relatedPerson,
      TRANSACTION_LEND_BORROW_NAME.LEND,
      TRANSACTION_LEND_BORROW_NAME.COLLECT_DEBTS,
    ]);
  },
);

it('does not turn a failed report read into an empty result', async () => {
  const input = { relatedPerson: 'Synthetic', type: TRANSACTION_CATEGORY_TYPE.EXPENSE };
  const error = new Error('Safe technical database error');
  mockAll.mockRejectedValueOnce(error);
  await expect(queryGetDebtLoanDetailByPerson(input)).rejects.toBe(error);

  mockAll.mockRejectedValueOnce(error);
  await expect(reportLocalQuery.queryGetDebtLoanDetailByPerson(input)).rejects.toThrow(
    'Failed to get debt/loan detail by person',
  );
});
