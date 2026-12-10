'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { isDeepStrictEqual } = require('node:util');
const ts = require('typescript');
const Q = require('@nozbe/watermelondb/QueryDescription');
const { appSchema, tableSchema } = require('@nozbe/watermelondb/Schema');
const { sanitizedRaw } = require('@nozbe/watermelondb/RawRecord');
const { encodeSchema } = require('@nozbe/watermelondb/adapters/sqlite/encodeSchema');

const tree = path.resolve(process.argv[2] || '.');
const expectedVersion = process.argv[3] || 'corrected';
assert(['original', 'reviewed', 'corrected'].includes(expectedVersion));
assert.equal(new Date(2026, 11, 1).toISOString(), '2026-11-30T17:00:00.000Z', 'Set TZ=Asia/Ho_Chi_Minh');

const source = path.join(tree, 'src');
const original = !fs.existsSync(path.join(source, 'modules/report/repositories/local'));
const NativeDate = Date;
const day = NativeDate.UTC(2026, 11, 5, 12);
const [first, second, spend, earn, lend, sub, other] = [
  'p30-account-a', 'p30-account-b', 'p38-category-spend', 'p38-category-earn',
  'p38-category-lend', 'p38-category-child', 'p38-category-other',
];
const person = "Synthetic O'Brien";
const missing = 'Synthetic missing person';

function buildLoader(database) {
  const cache = new Map();
  function load(file) {
    const resolved = [file + '.ts', path.join(file, 'index.ts')].find((name) => fs.existsSync(name));
    assert(resolved, 'Missing project module: ' + path.relative(source, file));
    if (cache.has(resolved)) return cache.get(resolved).exports;
    const module = { exports: {} };
    cache.set(resolved, module);
    const { outputText } = ts.transpileModule(fs.readFileSync(resolved, 'utf8'), {
      fileName: resolved,
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        esModuleInterop: true,
      },
    });
    const requireSource = (name) => {
      if (name === '@nozbe/watermelondb') return { Q, appSchema, tableSchema };
      if (/^(core\/)?database\/index$/.test(name)) return { database };
      if (name.startsWith('.')) return load(path.resolve(path.dirname(resolved), name));
      if (/^(core|database|modules|utils)\//.test(name)) return load(path.join(source, name));
      assert(['date-fns', 'lodash/get'].includes(name), 'Unexpected runtime import: ' + name);
      return require(name);
    };
    new Function('require', 'module', 'exports', outputText)(requireSource, module, module.exports);
    return module.exports;
  }
  return (name) => load(path.join(source, name));
}

function insert(sqlite, schema, name, fields) {
  const record = sanitizedRaw(fields, schema.tables[name]);
  const keys = Object.keys(record);
  const columns = keys.map((key) => '"' + key + '"').join(', ');
  const placeholders = keys.map(() => '?').join(', ');
  sqlite.prepare('INSERT INTO "' + name + '" (' + columns + ') VALUES (' + placeholders + ')')
    .run(...keys.map((key) => record[key]));
}

function windowFor(range) {
  const windows = {
    now: [NativeDate.UTC(2026, 11, 5), NativeDate.UTC(2026, 11, 6) - 1],
    month: [Date.parse('2026-11-30T17:00:00Z'), Date.parse('2026-12-31T17:00:00Z') - 1],
    quart: [Date.parse('2026-09-30T17:00:00Z'), Date.parse('2026-12-31T17:00:00Z') - 1],
    year: [Date.parse('2025-12-31T17:00:00Z'), Date.parse('2026-12-31T17:00:00Z') - 1],
  };
  return windows[range];
}

function buildCases(T) {
  // These six transaction rows mirror the committed Phase 3.8 native fixture.
  const native = [
    { id: 'p38-expense', accountId: first, amount: -30, transactionType: T.EXPENSE, categoryId: spend, recordAt: day },
    { id: 'p38-income', accountId: first, amount: 40, transactionType: T.INCOME, categoryId: earn, recordAt: day + 1 },
    { id: 'p38-transfer', accountId: first, toAccountId: second, amount: -20, toAmount: 20, fee: 2, transactionType: T.TRANSFER, recordAt: day + 2 },
    { id: 'p38-adjustment', accountId: second, amount: -5, transactionType: T.ADJUSTMENT, recordAt: day + 3 },
    { id: 'p38-lend', accountId: first, amount: -10, transactionType: T.EXPENSE, categoryId: lend, relatedPerson: person, recordAt: day + 4 },
    { id: 'p38-excluded', accountId: first, amount: -7, transactionType: T.EXPENSE, categoryId: spend, excludeReport: 1, recordAt: day + 5 },
  ];
  const row = (tag, amount, transactionType, categoryId, flag, recordAt = day, status = 'created') => ({
    id: tag, accountId: first, amount, transactionType, categoryId, excludeReport: flag,
    recordAt, _status: status,
  });
  const result = (income, expense, groups) => ({ totals: [income, expense], groups });
  const empty = result(null, null, []);
  const bNative = result(40, 52, [[spend, 37], [lend, 10]]);
  const c1Native = result(40, 45, [[spend, 30], [lend, 10]]);
  const explicitZero = native.map((tx) => ({ excludeReport: 0, ...tx }));
  const specs = [
    { id: 'legacy-null', rows: native, original: bNative, reviewed: empty, corrected: c1Native },
    { id: 'explicit-zero', rows: explicitZero, original: bNative, reviewed: c1Native, corrected: c1Native },
    { id: 'explicit-zero-usd', rows: explicitZero, currency: 'USD', original: bNative, reviewed: c1Native, corrected: c1Native },
    {
      id: 'mixed',
      rows: [
        row('ordinary-null', -30, T.EXPENSE, spend, null),
        row('ordinary-zero', -15, T.EXPENSE, sub, 0),
        row('flagged-expense', -7, T.EXPENSE, spend, 1),
        row('other-zero', -12, T.EXPENSE, other, 0),
        row('other-null', -4, T.EXPENSE, other, null),
        row('income-null', 40, T.INCOME, earn, null),
        row('income-zero', 6, T.INCOME, earn, 0),
        row('flagged-income', 10, T.INCOME, earn, 1),
        row('transfer-null', -87, T.TRANSFER, spend, null),
        row('transfer-zero', 91, T.TRANSFER, spend, 0),
        row('old-null', -100, T.EXPENSE, other, null, NativeDate.UTC(2026, 10, 10)),
        row('deleted-null', -100, T.EXPENSE, spend, null, day, 'deleted'),
        row('deleted-zero', 200, T.INCOME, earn, 0, day, 'deleted'),
      ],
      original: result(56, 68, [[spend, 52], [other, 16]]),
      reviewed: result(6, 27, [[spend, 15], [other, 12]]),
      corrected: result(46, 61, [[spend, 45], [other, 16]]),
    },
    {
      id: 'all-excluded',
      rows: [row('all-in', 88, T.INCOME, earn, 1), row('all-out', -33, T.EXPENSE, spend, 1)],
      original: result(88, 33, [[spend, 33]]), reviewed: empty, corrected: empty,
    },
    { id: 'empty', rows: [], original: empty, reviewed: empty, corrected: empty },
  ];
  for (const range of ['now', 'month', 'quart', 'year']) {
    const [start, end] = windowFor(range);
    specs.push({
      id: range + '-boundary', range,
      rows: [
        row('before-start-null', -100, T.EXPENSE, other, null, start - 1),
        row('inclusive-start-null', 4, T.INCOME, earn, null, start),
        row('flagged-at-start', 5, T.INCOME, earn, 1, start),
        row('inclusive-end-zero', -6, T.EXPENSE, spend, 0, end),
        row('after-end-zero', 100, T.INCOME, earn, 0, end + 1),
      ],
      original: result(9, 6, [[spend, 6]]), reviewed: result(0, 6, [[spend, 6]]),
      corrected: result(4, 6, [[spend, 6]]),
    });
  }
  return specs;
}

async function main() {
  global.Date = new Proxy(NativeDate, {
    construct(target, args, newTarget) {
      return Reflect.construct(target, args.length ? args : [day], newTarget);
    },
    get(target, key) {
      return key === 'now' ? () => day : Reflect.get(target, key);
    },
  });
  let sqlite;
  let statements = [];
  const get = () => ({ query: (...clauses) => ({
    async unsafeFetchRaw() {
      const query = clauses.find(({ type }) => type === 'sqlQuery');
      assert.match(query?.sql, /^\s*SELECT\b/i);
      statements.push({ sql: query.sql, values: query.values });
      return sqlite.prepare(query.sql).all(...query.values);
    },
  }) });
  const load = buildLoader({ get, collections: { get }, read: (run) => run() });
  const dbRoot = original ? 'database' : 'core/database';
  const schema = load(dbRoot + '/schema').default;
  const tables = load(dbRoot + '/constants');
  const { TRANSACTION_TYPE: T } = load(original ? 'utils/constants' : 'modules/transaction/constants');
  const { TRANSACTION_CATEGORY_TYPE: C, TRANSACTION_LEND_BORROW_NAME: N } =
    load(original ? 'utils/constants' : 'modules/category/constants');
  const functional = load(original ? 'database/querying/report.query' : 'modules/report/repositories/local/report.query');
  const { reportLocalQuery: repository } = load(original ? 'database/querying/report' : 'modules/report/repositories/local/report.repository');
  const readers = [['functional', functional], ['repository', repository]];
  const results = [];

  function fixture(spec) {
    sqlite = new DatabaseSync(':memory:');
    sqlite.exec(encodeSchema(schema));
    for (const [id, opening] of [[first, 125], [second, 275]]) {
      insert(sqlite, schema, tables.ACCOUNTS, {
        id, accountName: id, initialAmount: opening, accountTypeId: 1, isActive: true,
        currency: spec.currency || 'VND',
      });
    }
    const categories = [
      [spend, 'Synthetic expense', C.EXPENSE],
      [earn, 'Synthetic income', C.INCOME],
      [lend, N.LEND, C.EXPENSE],
    ];
    if (spec.id === 'mixed') {
      categories.push([sub, 'Synthetic expense child', C.EXPENSE, spend],
        [other, 'Synthetic other expense', C.EXPENSE]);
    }
    for (const [id, categoryName, categoryType, parentId] of categories) {
      insert(sqlite, schema, tables.TRANSACTION_CATEGORY, { id, categoryName, categoryType, parentId });
    }
    for (const tx of spec.rows) insert(sqlite, schema, tables.TRANSACTIONS, tx);
    // Debt probes observe ids and amounts; provide the native fixture's linked lend balance.
    if (spec.rows.some((tx) => tx.id === 'p38-lend')) {
      insert(sqlite, schema, tables.BALANCE, { id: 'p38-balance-lend', accountId: first, transactionId: 'p38-lend' });
    }
  }

  function record(id, reader, actual, expected, metadataOkay) {
    const ok = metadataOkay && isDeepStrictEqual(actual, expected);
    results.push({ id, reader, actual, expected, metadataOkay, ok, statements });
    statements = [];
  }

  for (const spec of buildCases(T)) {
    fixture(spec);
    try {
      const range = spec.range || 'month';
      const [start, end] = windowFor(range);
      for (const [label, reader] of readers) {
        const { totalAmount, categoryGroup } = await reader.getExpenseIncomeInRangeDate(range);
        const actual = {
          totals: totalAmount.map(({ income, expense }) => [income, expense])[0],
          groups: categoryGroup.map(({ categoryParentId, expense }) => [categoryParentId, expense]),
        };
        record(spec.id, label, actual, spec[expectedVersion],
          totalAmount.length === 1 && statements.length === 2 &&
          statements.every(({ sql, values }) => sql.includes('BETWEEN ' + start + ' AND ' + end) && values.length === 0));
        if (spec.id === 'legacy-null') {
          for (const name of [person, missing]) {
            let debt;
            try {
              const rows = await reader.queryGetDebtLoanDetailByPerson({ relatedPerson: name, type: C.EXPENSE });
              debt = rows.map(({ id, amount }) => [id, amount]);
            } catch {
              debt = 'error';
            }
            const expected = name === missing ? [] : expectedVersion === 'original' ? 'error' : [['p38-lend', -10]];
            record(name === missing ? 'missing-person' : 'apostrophe-person', label, debt, expected,
              statements.length === 1 && isDeepStrictEqual(statements[0].values, original ? [] : [name]));
          }
        }
      }
    } finally {
      sqlite.close();
    }
  }
  console.log(JSON.stringify({ expectedVersion, sqliteVersion: process.versions.sqlite, results }, null, 2));
  process.exitCode = results.every(({ ok }) => ok) ? 0 : 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 2;
}).finally(() => {
  global.Date = NativeDate;
});
