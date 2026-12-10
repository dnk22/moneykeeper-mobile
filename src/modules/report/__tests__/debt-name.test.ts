import { TRANSACTION_CATEGORY_TYPE } from 'modules/category/constants';
import { queryGetDebtLoanDetailByPerson } from '../repositories/local/report.query';
import { reportLocalQuery } from '../repositories/local/report.repository';

jest.mock('@nozbe/watermelondb', () => ({
  Q: jest.requireActual('@nozbe/watermelondb/QueryDescription'),
}));

jest.mock('core/database/index', () => {
  const unsafeFetchRaw = jest.fn();
  const query = jest.fn(() => ({ unsafeFetchRaw }));
  const get = () => ({ query });
  return {
    database: { read: (run: () => Promise<unknown>) => run(), get, collections: { get } },
    query,
    unsafeFetchRaw,
  };
});

const { query, unsafeFetchRaw } = jest.requireMock('core/database/index') as {
  query: jest.Mock;
  unsafeFetchRaw: jest.Mock;
};

const paths = [
  { label: 'query', fetch: queryGetDebtLoanDetailByPerson },
  {
    label: 'repository',
    fetch: reportLocalQuery.queryGetDebtLoanDetailByPerson.bind(reportLocalQuery),
  },
];

beforeEach(() => jest.clearAllMocks());

it.each(paths)('binds a name containing an apostrophe in the $label path', async ({ fetch }) => {
  const relatedPerson = "O'Connor";
  const details = [{ id: 'fixture-debt', amount: -20 }];
  unsafeFetchRaw.mockResolvedValueOnce(details);

  await expect(fetch({ relatedPerson, type: TRANSACTION_CATEGORY_TYPE.EXPENSE })).resolves.toEqual(
    details,
  );

  expect(query).toHaveBeenCalledTimes(1);
  expect(query).toHaveBeenCalledWith(
    expect.objectContaining({
      type: 'sqlQuery',
      sql: expect.stringContaining('trans.relatedPerson = ?'),
      values: [relatedPerson],
    }),
  );
  expect(query.mock.calls[0][0].sql).not.toContain(relatedPerson);
});
