'use strict';

// Replay the actual legacy and candidate Report sources against disposable SQLite databases.
// Only persistence transport is replaced. iOS OP-SQLite/JSI is not exercised.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const ts = require('typescript');
const { drizzle } = require('drizzle-orm/op-sqlite');

const tree = path.resolve(__dirname, '../../..');
const baseline = '598111401aa1ff5ea6b56daddfe8804cf3f87f17';
const src = 'src/';
const moduleRoot = 'modules/report/repositories/local/';
const NativeDate = Date;
const fixtureClock = NativeDate.UTC(2026, 11, 5, 12);
const account = "cash-account";
const card = 'credit-card';
const name = "Synthetic O'Brien_%";
const unrelatedName = "Synthetic O'Brien_AX";
const dateStart = new Date('2026-12-01T12:00:00.000Z');
const dateEnd = new Date('2026-12-31T12:00:00.000Z');

function makeLoader(ref, bridge) {
  const cache = new Map();
  function read(relativePath) {
    const absolutePath = path.join(tree, relativePath);
    if (!ref) return fs.existsSync(absolutePath) ? fs.readFileSync(absolutePath, 'utf8') : null;
    try {
      return execFileSync('git', ['show', ref + ':' + relativePath], {
        cwd: tree, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
      });
    } catch {
      return null;
    }
  }
  function load(file) {
    if (cache.has(file)) return cache.get(file).exports;
    for (const candidate of [file + '.ts', file + '/index.ts']) {
      const text = read(src + candidate);
      if (text === null) continue;
      const compiled = ts.transpileModule(text, {
        fileName: candidate,
        compilerOptions: {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.CommonJS,
          esModuleInterop: true,
        },
      }).outputText;
      const mod = { exports: {} };
      cache.set(file, mod);
      const requireProject = (specifier) => {
        if (specifier in bridge) return bridge[specifier];
        if (specifier.startsWith('.')) {
          return load(path.posix.normalize(path.posix.join(path.posix.dirname(candidate), specifier)));
        }
        if (/^(core|modules)\//.test(specifier)) return load(specifier);
        assert(['date-fns', 'lodash/get', 'drizzle-orm'].includes(specifier), specifier);
        return require(specifier);
      };
      new Function('require', 'module', 'exports', compiled)(requireProject, mod, mod.exports);
      return mod.exports;
    }
    assert.fail(`Missing project module ${file} in ${ref ?? 'candidate'}`);
  }
  return load;
}

let db;
let calls = [];
function select(sql, params) {
  assert.match(sql, /^\s*SELECT\b/i);
  calls.push({ sql, params });
  return db.prepare(sql).all(...params);
}

const getLegacyCollection = () => ({
  query: (...clauses) => ({
    async unsafeFetchRaw() {
      const { sql, params } = clauses.find((query) => typeof query?.sql === 'string');
      return select(sql, params);
    },
  }),
});
const loadLegacy = makeLoader(baseline, {
  'core/database/index': {
    database: {
      get: getLegacyCollection,
      read: (work) => work(),
      collections: { get: getLegacyCollection },
    },
  },
  '@nozbe/watermelondb': {
    // Q.unsafeSqlQuery passes its SQL string and positional parameters directly to the adapter.
    Q: { unsafeSqlQuery: (sql, params = []) => ({ sql, params }), experimentalJoinTables: () => null },
    appSchema: (schema) => schema,
    tableSchema: (table) => table,
  },
});
const client = drizzle({
  async execute(sql, params) {
    return { rows: select(sql, params) };
  },
}, { jit: false, logger: false, paramsInErrors: false });

const loadCandidate = makeLoader(null, {
  'core/database/client/database.client': { withDatabase: (work) => work(client) },
});

const legacySchema = loadLegacy('core/database/schema').default;
const legacyColumns = Object.fromEntries(legacySchema.tables.map(({ name, columns }) => [name, columns]));
const legacyDDL = legacySchema.tables.map(({ name, columns }) => {
  // Reproduce the pinned WatermelonDB SQLite encoder's table and index definitions from its schema.
  const fields = columns.map(({ name: column }) => `"${column}"`).join(', ');
  const indexes = [
    ...columns.filter(({ isIndexed }) => isIndexed).map(({ name: column }) => column),
    '_status',
  ].map((column) => `CREATE INDEX "${name}_${column}" ON "${name}" ("${column}");`).join('');
  return `CREATE TABLE "${name}" ("id" PRIMARY KEY, "_changed", "_status", ${fields});` + indexes;
}).join('\n');

const migrationRoot = path.join(tree, 'src/core/database/migrations/generated');
const candidateDDL = fs.readdirSync(migrationRoot, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort()
  .map((folder) => fs.readFileSync(path.join(migrationRoot, folder, 'migration.sql'), 'utf8'))
  .join('\n');
assert(candidateDDL, 'Run Drizzle Kit generation before this fixture');

const types = loadLegacy('modules/transaction/constants').TRANSACTION_TYPE;
const {
  TRANSACTION_CATEGORY_TYPE: categoryType,
  TRANSACTION_LEND_BORROW_NAME: categoryNames,
} = loadLegacy('modules/category/constants');
const { ACCOUNT_CATEGORY_ID: accountType } = loadLegacy('modules/account/constants');
const { VIEW_EXPENSE_INCOME_REPORT_BY: period } = loadLegacy('modules/report/constants/report.constants');

function insert(table, fields) {
  const defaults = Object.fromEntries(legacyColumns[table].map(({ name: column, type, isOptional }) => [
    column, isOptional ? null : type === 'string' ? '' : 0,
  ]));
  const row = { _changed: '', _status: 'synced', ...defaults, ...fields };
  const names = Object.keys(row).map((key) => `"${key}"`).join(', ');
  const placeholders = Object.keys(row).map(() => '?').join(', ');
  db.prepare(`INSERT INTO "${table}" (${names}) VALUES (${placeholders})`).run(...Object.values(row));
}

function fixtures(state) {
  if (state === 'empty') return;
  insert('account', { id: account, accountName: 'Synthetic cash', accountTypeId: accountType.MONEY, initialAmount: 125, isActive: 1, currency: 'VND' });
  insert('account', { id: card, accountName: 'Synthetic card', accountTypeId: accountType.CREDITCARD, initialAmount: 275, isActive: 1, currency: 'VND' });
  insert('account', { id: 'deleted-account', accountName: 'Synthetic deleted account', _status: 'deleted' });
  const categories = [
    ['expense', 'Ordinary expenses', categoryType.EXPENSE, null],
    ['child', 'Child expense', categoryType.EXPENSE, 'expense'],
    ['income', 'Ordinary income', categoryType.INCOME, null],
    ['lend', categoryNames.LEND, categoryType.EXPENSE, null],
    ['collect', categoryNames.COLLECT_DEBTS, categoryType.INCOME, null],
    ['borrow', categoryNames.BORROW, categoryType.INCOME, null],
    ['repayment', categoryNames.REPAYMENT, categoryType.EXPENSE, null],
  ];
  for (const [id, categoryName, kind, parentId] of categories) {
    insert('transaction_category', { id, categoryName, categoryType: kind, parentId });
  }

  const common = { accountId: account, excludeReport: state === 'null-flags' ? null : 0 };
  // Same six transactions as the committed C1 reference fixture.
  const native = [
    { id: 'spend', amount: -30, transactionType: types.EXPENSE, categoryId: 'expense' },
    { id: 'earn', amount: 40, transactionType: types.INCOME, categoryId: 'income' },
    { id: 'transfer', toAccountId: card, amount: -20, toAmount: 20, fee: 2, transactionType: types.TRANSFER },
    { id: 'adjust', accountId: card, amount: -5, transactionType: types.ADJUSTMENT },
    { id: 'lend', amount: -10, transactionType: types.EXPENSE, categoryId: 'lend', relatedPerson: name },
    { id: 'excluded', amount: -7, transactionType: types.EXPENSE, categoryId: 'expense', excludeReport: 1 },
  ];
  native.forEach((tx, i) => insert('finance_transaction', { ...common, recordAt: fixtureClock + i, ...tx }));
  if (state === 'extended') {
    const extra = [
      { id: 'related-name', amount: -1.125, transactionType: types.EXPENSE, categoryId: 'lend', relatedPerson: unrelatedName },
      { id: 'collect', amount: 4.125, transactionType: types.INCOME, categoryId: 'collect', relatedPerson: name },
      { id: 'borrow', amount: 16.25, transactionType: types.INCOME, categoryId: 'borrow', relatedPerson: name },
      { id: 'repayment', amount: -4.75, transactionType: types.EXPENSE, categoryId: 'repayment', relatedPerson: name },
      { id: 'child-expense', amount: -8.25, transactionType: types.EXPENSE, categoryId: 'child', excludeReport: null },
      { id: 'start-utc', amount: 0.5, transactionType: types.INCOME, categoryId: 'income', recordAt: NativeDate.UTC(2026, 11, 5) },
      { id: 'end-utc', amount: -0.75, transactionType: types.EXPENSE, categoryId: 'expense', recordAt: NativeDate.UTC(2026, 11, 6) - 1 },
      { id: 'after-utc', amount: -1.25, transactionType: types.EXPENSE, categoryId: 'expense', recordAt: NativeDate.UTC(2026, 11, 6) },
      { id: 'deleted-debt', amount: -10000, transactionType: types.EXPENSE, categoryId: 'lend', relatedPerson: name, _status: 'deleted' },
      { id: 'different-month', accountId: card, amount: -10.5, transactionType: types.EXPENSE, categoryId: 'expense', recordAt: NativeDate.UTC(2026, 10, 5) },
      { id: 'q3', accountId: card, amount: -12.5, transactionType: types.EXPENSE, categoryId: 'expense', recordAt: NativeDate.UTC(2026, 8, 5) },
      { id: 'previous-year', accountId: card, amount: 17.5, transactionType: types.INCOME, categoryId: 'income', recordAt: NativeDate.UTC(2025, 11, 5) },
    ];
    extra.forEach((tx) => insert('finance_transaction', { ...common, recordAt: fixtureClock, ...tx }));
  }

  insert('balance', { id: 'lend-balance', accountId: account, transactionId: 'lend', _id: 1, closingAmount: 88.125, dateRecord: fixtureClock });
  insert('balance', { id: 'later-balance', accountId: account, _id: 2, closingAmount: 90.25, dateRecord: fixtureClock });
  insert('balance', { id: 'card-balance', accountId: card, _id: 3, closingAmount: -42.75, dateRecord: fixtureClock });
  insert('balance', { id: 'deleted-account-balance', accountId: 'deleted-account', _id: 4, closingAmount: 10000, dateRecord: fixtureClock });
}

function queries(isFacade) {
  const bound = { startDate: dateStart, endDate: dateEnd };
  const report = { startDate: new Date('2025-01-01T12:00:00Z'), endDate: dateEnd };
  const lookups = [
    ['queryGetAllBalance'],
    ['queryGetSummaryAccountById', { accountId: account }],
    ['queryGetSummaryAccountById', { accountId: 'missing-account' }],
    ['queryGetCurrentBalanceCreditCardByAccountId', { accountId: card }],
    ['queryGetCurrentBalanceCreditCardByAccountId', { accountId: 'missing-account' }],
    ['queryGetPaymentDueCreditCardByAccountId', { ...bound, accountId: account }],
    ['queryGetPaymentDueCreditCardByAccountId', { endDate: 0, startDate: 0, accountId: card }],
    ['getCurrentBalanceAllAccount'],
    ...['now', 'month', 'quart', 'year'].map((range) => ['getExpenseIncomeInRangeDate', range]),
    ...[true, false].flatMap((isDebt) => [
      ['queryAccountStatement', isFacade ? { isDebt } : isDebt],
      ['queryGetDebtLoanList', { isDebt }],
      ['queryGetDebtLoanStatementSummary', { isDebt }],
    ]),
    ...[categoryType.EXPENSE, categoryType.INCOME].flatMap((type) =>
      [name, unrelatedName, 'Synthetic missing'].map((relatedPerson) => [
        'queryGetDebtLoanDetailByPerson', { relatedPerson, type },
      ])),
    ...[true, false].flatMap((isIncludesDetLoan) => [
      ['queryGetExpenseIncomeReportByCurrentDate', { ...bound, isIncludesDetLoan }],
      ...Object.values(period).filter(Number.isInteger).map((type) => [
        'queryGetExpenseIncomeReportGroupByDate', { ...report, type, isIncludesDetLoan },
      ]),
    ]),
  ];
  return lookups;
}

async function execute(state, source, isFacade) {
  db = new DatabaseSync(':memory:');
  try {
    db.exec(source === loadLegacy ? legacyDDL : candidateDDL);
    fixtures(state);
    const methods = isFacade
      ? source(moduleRoot + 'report.repository').reportLocalQuery
      : source(moduleRoot + 'report.query');
    const result = [];
    for (const [method, params] of queries(isFacade)) {
      calls = [];
      // The legacy all-balance query logs raw rows. Don't emit even synthetic rows in parity output.
      const originalLog = console.log;
      if (source === loadLegacy) console.log = () => {};
      let value;
      try {
        value = await methods[method](params);
      } finally {
        console.log = originalLog;
      }
      if (method === 'queryGetDebtLoanDetailByPerson') {
        assert.equal(calls.length, 1);
        const [query] = calls;
        assert.match(query.sql, /trans\.relatedPerson = \?/);
        assert(!query.sql.includes(params.relatedPerson));
        assert.equal(query.params[0], params.relatedPerson);
      }
      result.push({ method, params, value, statements: calls.length });
    }
    return result;
  } finally {
    db.close();
  }
}

async function main() {
  assert.equal(new NativeDate(2026, 11, 1).toISOString(), '2026-11-30T17:00:00.000Z', 'Set TZ=Asia/Ho_Chi_Minh');
  global.Date = new Proxy(NativeDate, {
    construct(target, args, newTarget) {
      return Reflect.construct(target, args.length ? args : [fixtureClock], newTarget);
    },
    get(target, key) {
      return key === 'now' ? () => fixtureClock : Reflect.get(target, key);
    },
  });
  let comparisons = 0;
  let statements = 0;
  for (const state of ['null-flags', 'explicit-zero', 'extended', 'empty']) {
    for (const isFacade of [false, true]) {
      const label = isFacade ? 'repository' : 'functional';
      const expected = await execute(state, loadLegacy, isFacade);
      const actual = await execute(state, loadCandidate, isFacade);
      actual.forEach((read, index) => {
        assert.deepStrictEqual(read, expected[index], `${state} ${label} ${read.method}`);
        statements += read.statements;
      });
      comparisons += actual.length;
      if (state === 'null-flags' || state === 'explicit-zero') {
        const { value: { totalAmount, categoryGroup } } = actual.find(
          ({ method, params }) => method === 'getExpenseIncomeInRangeDate' && params === 'month',
        );
        assert.deepStrictEqual([totalAmount[0].income, totalAmount[0].expense, categoryGroup[0].expense], [40, 45, 30]);
      }
    }
  }
  console.log(JSON.stringify({
    baseline, engine: dbEngineVersion(), runtime: process.version, fixtures: 4,
    publicEntryPoints: 2, comparisons, statementsPerSide: statements,
    result: 'PASS', nativeOPSqliteVerified: false,
  }, null, 2));
}

function dbEngineVersion() {
  const sqlite = new DatabaseSync(':memory:');
  try {
    return sqlite.prepare('SELECT sqlite_version() AS version').get().version;
  } finally {
    sqlite.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
