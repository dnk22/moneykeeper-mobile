// Run with Node 24+. Real SQLite and the published Drizzle adapter execute repository SQL.
// The port is not OP-SQLite native/JSI and does not establish iOS compatibility.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const test = require('node:test');
const ts = require('typescript');

const repoRoot = path.resolve(__dirname, '../../..');
const oldLoad = Module._load;
const oldResolve = Module._resolveFilename;
const oldTsExtension = require.extensions['.ts'];
let sqlite;

function syntheticDriver() {
  const connection = new DatabaseSync(':memory:');
  sqlite = connection;
  return {
    async execute(query, bindings = []) {
      const statement = connection.prepare(query);
      if (statement.columns().length) return { rows: statement.all(...bindings), rowsAffected: 0 };
      return { rows: [], rowsAffected: Number(statement.run(...bindings).changes) };
    },
    async executeRaw(query, bindings = []) {
      const statement = connection.prepare(query);
      statement.setReturnArrays(true);
      return { rawRows: statement.all(...bindings) };
    },
    async closeAsync() {
      connection.close();
    },
  };
}

function loadCandidate() {
  // This isolated CLI process loads the app's TypeScript and aliases without Metro.
  require.extensions['.ts'] = (module, file) => {
    const source = fs.readFileSync(file, 'utf8');
    const { outputText } = ts.transpileModule(source, {
      fileName: file,
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    module._compile(outputText, file);
  };
  Module._resolveFilename = function mapAlias(request, ...args) {
    const resolved = /^(core|modules)\//.test(request)
      ? path.join(repoRoot, 'src', request)
      : request;
    return oldResolve.call(this, resolved, ...args);
  };
  Module._load = function replaceNative(request, ...args) {
    if (request === '@op-engineering/op-sqlite') return { open: syntheticDriver };
    return oldLoad.call(this, request, ...args);
  };
  try {
    return {
      ...require('core/database/client/database.client'),
      ...require('modules/category/repositories/local/category.repository'),
      ...require('modules/bank/repositories/local/bank.repository'),
      ...require('modules/contact/repositories/local/contact.repository'),
      ...require('core/sync/repositories/local/sync-queue.repository'),
      ...require('core/sync/sync-queue.types'),
      ...require('core/firebase/shared/firebase.payload'),
    };
  } finally {
    Module._load = oldLoad;
    Module._resolveFilename = oldResolve;
    if (oldTsExtension) require.extensions['.ts'] = oldTsExtension;
    else delete require.extensions['.ts'];
  }
}

const candidate = loadCandidate();

function fixture(title, verify) {
  test(title, async () => {
    await candidate.initializeDatabase();
    try {
      await verify();
    } finally {
      await candidate.closeDatabase();
    }
  });
}

const ids = (rows) => rows.map(({ id }) => id).sort();

fixture(
  'category list keeps its two exclusion rules, projection and nullable legacy predicates',
  async () => {
    await candidate.upsertInitialCategories(
      [
        {
          id: 'lend',
          categoryName: 'Cho vay',
          categoryType: 0,
          useCount: 5,
          lastUseAt: 10,
          isSystem: true,
        },
        { id: 'literal', categoryName: '"Cho vay"', categoryType: 0, useCount: 4, isSystem: false },
        {
          id: "null'count",
          categoryName: 'Uncounted',
          categoryType: 0,
          useCount: null,
          lastUseAt: 20,
        },
        { id: 'never-used', categoryName: 'New', categoryType: 0, useCount: 0, lastUseAt: 30 },
        { id: 'deleted', categoryName: 'Deleted', categoryType: 0, useCount: 9, lastUseAt: 60 },
        { id: 'adjustment', categoryName: 'Other type', categoryType: 1 },
      ],
      () => undefined,
    );
    await candidate.categoriesLocalQuery.deleteCategoryById('deleted');
    const categories = candidate.categoriesLocalQuery;
    const expenses = await categories.getExpenseIncome({ type: 0 });
    assert.deepEqual(ids(expenses), ['literal', 'never-used', "null'count"]);
    assert.deepEqual(Object.keys(expenses[0]).sort(), [
      'categoryName',
      'categoryType',
      'dictionaryKey',
      'icon',
      'id',
      'isSystem',
      'parentId',
      'sortOrder',
    ]);
    assert.deepEqual(ids(await categories.getLendBorrowData()), ['lend']);
    assert.deepEqual(ids(await categories.getParentCategoryList(0)), [
      'lend',
      'never-used',
      "null'count",
    ]);
    assert.deepEqual(
      ids(await categories.getMostUsedOrRecentCategories({ categoryType: 0, column: 'useCount' })),
      ['literal', "null'count"],
    );
    assert.deepEqual(
      (
        await categories.getMostUsedOrRecentCategories({ categoryType: 0, column: 'lastUseAt' })
      ).map(({ id }) => id),
      ['never-used', "null'count"],
    );
    assert.equal((await categories.getCategoryById('lend')).isSystem, 1);
    assert.equal((await categories.getCategoryById("null'count")).isSystem, null);
    assert.deepEqual(await categories.getCategoryById('missing'), {});
    assert.deepEqual(await categories.getCategoryById('deleted'), {});
  },
);

fixture(
  'category normalized creates preserve the wire payload and direct-child delete policy',
  async () => {
    const categories = candidate.categoriesLocalQuery;
    const created = await categories.addCategory({
      categoryName: ' Party ',
      categoryType: 0,
      isSystem: false,
    });
    assert.match(created.id, /^[0-9a-zA-Z]{16}$/);
    assert.deepEqual(candidate.convertDataToFb(created), {
      id: created.id,
      _status: undefined,
      _changed: undefined,
      remoteId: null,
      categoryName: 'Party',
      categoryType: 0,
      dictionaryKey: 0,
      parentId: null,
      description: null,
      icon: null,
      isSystem: false,
      useCount: null,
      sortOrder: null,
      lastUseAt: null,
    });
    await candidate.upsertInitialCategories(
      [
        { id: 'child', categoryName: 'Child', categoryType: 0, parentId: created.id },
        { id: 'grandchild', categoryName: 'Grandchild', categoryType: 0, parentId: 'child' },
      ],
      () => undefined,
    );
    await categories.updateCategoryUseCount(created.id);
    assert.equal((await categories.getCategoryById(created.id)).useCount, 1);
    await categories.deleteCategoryById(created.id);
    assert.deepEqual(await categories.getCategoryById(created.id), {});
    assert.deepEqual(await categories.getCategoryById('child'), {});
    assert.equal((await categories.getCategoryById('grandchild')).categoryName, 'Grandchild');
  },
);

fixture('bank import preserves explicit IDs and existing search/type behavior', async () => {
  await candidate.upsertInitialBanks(
    [
      {
        id: "bank'1",
        bankName: ' B Bank ',
        shortName: 'B A',
        bankCode: 'b',
        type: '0',
        isSystem: true,
      },
      { id: 'wallet', bankName: ' Wallet ', shortName: 'B-A', bankCode: 'w', type: '1' },
      { id: 'cash', bankName: 'Cash', shortName: '', bankCode: 'c', type: '0' },
    ],
    () => undefined,
  );
  const banks = candidate.banksLocalQuery;
  assert.deepEqual(ids(await banks.getAllBanks({})), ["bank'1", 'cash', 'wallet']);
  assert.deepEqual(ids(await banks.getAllBanks({ text: '  ' })), ["bank'1", 'cash']);
  assert.deepEqual(ids(await banks.getAllBanks({ text: 'B%A' })), ["bank'1"]);
  assert.deepEqual(ids(await banks.getAllBanks({ type: 1, text: 'B_A' })), ['wallet']);
  assert.equal((await banks.getBankById("bank'1")).bankName, 'B Bank');
  assert.equal((await banks.getBankById("bank'1")).isSystem, true);
  assert.equal((await banks.getAllBanks({ text: 'B%A' }))[0].isSystem, 1);
  await candidate.upsertInitialBanks(
    [{ id: "bank'1", bankName: 'Updated', bankCode: 'b', type: '0' }],
    () => undefined,
  );
  assert.equal(await banks.isBankDataExist(), 3);
  assert.equal((await banks.getBankById("bank'1")).bankName, 'Updated');
  assert.equal((await banks.getBankById("bank'1"))._changed, 'bankName');
});

fixture(
  'contact prefix/suffix search, exact quoted names, insert acknowledgement and soft delete',
  async () => {
    assert.deepEqual(await candidate.queryAddNewContact("O'Neil"), { success: true });
    assert.deepEqual(await candidate.queryAddNewContact("O'Neil"), { success: true });
    assert.deepEqual(await candidate.queryCheckContactExist("O'Neil"), [{ contactCount: 1 }]);
    await candidate.queryAddNewContact('  Amy  ');
    await candidate.queryAddNewContact('');
    assert.deepEqual(
      (await candidate.queryAllContact()).map(({ contactName }) => contactName),
      ['Amy', "O'Neil"],
    );
    const [quote] = await candidate.queryAllContact('O%Neil');
    assert.equal(quote.contactName, "O'Neil");
    await candidate.queryUpdateContact({ id: quote.id, text: ' Edited ' });
    assert.deepEqual(await candidate.queryCheckContactExist('Edited'), [{ contactCount: 1 }]);
    await candidate.queryDeleteContact(quote.id);
    assert.deepEqual(await candidate.queryCheckContactExist('Edited'), [{ contactCount: 0 }]);
  },
);

fixture(
  'sync queue preserves lookup keys, action values, payload JSON and permanent removal',
  async () => {
    const queue = candidate.syncQueueLocalQuery;
    const action = candidate.SyncQueueAction;
    const original = await queue.updateSyncQueueItem({
      tableName: 'account',
      recordId: 'a',
      payload: { zero: 0, empty: null },
      action: action.CREATE,
    });
    const second = await queue.updateSyncQueueItem({
      tableName: 'account',
      recordId: 'b',
      payload: 'value',
      action: action.DELETE,
    });
    const differentTable = await queue.updateSyncQueueItem({
      tableName: 'finance_transaction',
      recordId: 'a',
      payload: null,
    });
    assert.equal(original.payload, '{"zero":0,"empty":null}');
    assert.equal(second.payload, '"value"');
    assert.equal(differentTable.payload, 'null');
    assert.notEqual(original.id, differentTable.id);
    assert.equal(second.action, 2);
    const changed = await queue.updateSyncQueueItem({
      tableName: 'account',
      recordId: 'a',
      action: action.UPDATE,
    });
    assert.equal(changed.id, original.id);
    assert.equal(changed.action, 1);
    assert.equal(changed.payload, '');
    const tableOnly = await queue.updateSyncQueueItem({ tableName: 'account', payload: { a: 1 } });
    assert.equal(tableOnly.id, original.id);
    assert.equal(tableOnly.recordId, 'a');
    assert.equal(tableOnly.action, 1);
    const explicitBlank = await queue.updateSyncQueueItem({ tableName: 'account', recordId: '' });
    assert.equal(explicitBlank.id, original.id);
    assert.equal(explicitBlank.recordId, '');
    assert.deepEqual(
      {
        ...sqlite
          .prepare('SELECT created_at, updated_at FROM sync_queue WHERE id = ?')
          .get(original.id),
      },
      { created_at: 0, updated_at: 0 },
    );
    assert.deepEqual(await queue.getSyncQueueItemById(second.id), second);
    await queue.removeSyncQueueItem(second.id);
    assert.equal(await queue.getSyncQueueItemById(second.id), null);
    await queue.clearAllSyncQueueItems();
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM sync_queue').get().n, 0);
  },
);

fixture(
  'catalog bootstrap rollback prevents a superseded or invalid batch from partially writing',
  async () => {
    let checks = 0;
    await assert.rejects(
      candidate.upsertInitialCategories(
        [
          { id: '1', categoryName: 'First', categoryType: 0 },
          { id: '2', categoryName: 'Second', categoryType: 0 },
        ],
        () => {
          if (++checks === 2) throw new Error('synthetic superseded session');
        },
      ),
    );
    assert.deepEqual(await candidate.categoriesLocalQuery.getCategoryById('1'), {});
    assert.deepEqual(await candidate.categoriesLocalQuery.getCategoryById('2'), {});

    await assert.rejects(
      candidate.upsertInitialBanks(
        [
          { id: 'duplicate', type: '1', bankName: 'First' },
          { id: 'duplicate', type: '1', bankName: 'Second' },
        ],
        () => undefined,
      ),
    );
    assert.equal(await candidate.banksLocalQuery.isBankDataExist(), 0);
  },
);
