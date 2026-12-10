// Copy to a temporary root entry in a detached checkout. Run only on QA-PROBE.
import React, { useEffect, useState } from 'react';
import { AppRegistry, Text, View } from 'react-native';
import { database } from './src/core/database';
import { ACCOUNTS, BALANCE, SYNC_QUEUE, TRANSACTIONS, TRANSACTION_CATEGORY } from './src/core/database/constants';
import { SyncQueueAction } from './src/core/database/models/syncQueue.model';
import { syncQueueLocalQuery } from './src/core/sync/repositories/local/sync-queue.repository';
import { storageService } from './src/core/storage';
import { MMKV_KEY } from './src/core/storage/const';
import { useAuthStore } from './src/modules/auth/store';
import { useSettingsStore } from './src/modules/settings/store';
import { useAccountStore } from './src/modules/account/store';
import { useCategoryStore } from './src/modules/category/store';
import { balanceLocalQuery } from './src/modules/balance/repositories/local';
import { TRANSACTION_TYPE } from './src/modules/transaction/constants';
import { TRANSACTION_CATEGORY_TYPE, TRANSACTION_LEND_BORROW_NAME } from './src/modules/category/constants';
import * as functionalReport from './src/modules/report/repositories/local/report.query';
import { reportLocalQuery } from './src/modules/report/repositories/local/report.repository';

const role = '__PROBE_ROLE__';
const fixtureKind = '__PROBE_FIXTURE__';
const owner = 'synthetic-p38-probe-only';
const first = 'p30-account-a';
const second = 'p30-account-b';
const spend = 'p38-category-spend';
const earn = 'p38-category-earn';
const lend = 'p38-category-lend';
const person = "Synthetic O'Brien";
const day = Date.UTC(2026, 11, 5, 12);
const fixtures = [
  { id: 'p38-expense', accountId: first, amount: -30, transactionType: TRANSACTION_TYPE.EXPENSE, categoryId: spend, recordAt: day },
  { id: 'p38-income', accountId: first, amount: 40, transactionType: TRANSACTION_TYPE.INCOME, categoryId: earn, recordAt: day + 1 },
  { id: 'p38-transfer', accountId: first, toAccountId: second, amount: -20, toAmount: 20, fee: 2, transactionType: TRANSACTION_TYPE.TRANSFER, recordAt: day + 2 },
  { id: 'p38-adjustment', accountId: second, amount: -5, transactionType: TRANSACTION_TYPE.ADJUSTMENT, recordAt: day + 3 },
  { id: 'p38-lend', accountId: first, amount: -10, transactionType: TRANSACTION_TYPE.EXPENSE, categoryId: lend, relatedPerson: person, recordAt: day + 4 },
  { id: 'p38-excluded', accountId: first, amount: -7, transactionType: TRANSACTION_TYPE.EXPENSE, categoryId: spend, excludeReport: 1, recordAt: day + 5 },
];
const widgets = ['history', 'wallets', 'expenseAndIncome'];

function check(condition, label) {
  if (!condition) throw new Error(label);
}

async function seed() {
  for (const table of Object.keys(database.schema.tables)) {
    check(await database.get(table).query().fetchCount() === 0, 'Non-empty QA probe container');
  }
  await database.write(async () => {
    const accounts = database.get(ACCOUNTS);
    const categories = database.get(TRANSACTION_CATEGORY);
    const transactions = database.get(TRANSACTIONS);
    const changes = [
      ...[[first, 125], [second, 275]].map(([id, opening]) => accounts.prepareCreate((row) => {
        row._raw.id = id;
        Object.assign(row, { accountName: id, initialAmount: opening, accountTypeId: 1, isActive: true, currency: 'VND' });
      })),
      ...[[spend, 'Synthetic expense', TRANSACTION_CATEGORY_TYPE.EXPENSE],
        [earn, 'Synthetic income', TRANSACTION_CATEGORY_TYPE.INCOME],
        [lend, TRANSACTION_LEND_BORROW_NAME.LEND, TRANSACTION_CATEGORY_TYPE.EXPENSE],
      ].map(([id, categoryName, categoryType]) => categories.prepareCreate((row) => {
        row._raw.id = id;
        Object.assign(row, { categoryName, categoryType });
      })),
      ...fixtures.map(({ id, recordAt, ...fields }) => transactions.prepareCreate((row) => {
        row._raw.id = id;
        if (fixtureKind === 'explicit-zero') row.excludeReport = 0;
        Object.assign(row, fields, { recordAt: new Date(recordAt) });
      })),
    ];
    await database.batch(...changes);
  });
  for (const [accountId, opening] of [[first, 125], [second, 275]]) {
    await balanceLocalQuery.addNewBalance({ accountId, openAmount: opening, closingAmount: opening });
  }
  for (const row of fixtures) {
    await balanceLocalQuery.addNewBalance({
      accountId: row.accountId, transactionId: row.id, movementAmount: row.amount, dateRecord: new Date(row.recordAt),
    });
    if (row.toAccountId) {
      await balanceLocalQuery.addNewBalance({
        accountId: row.toAccountId, transactionId: row.id, movementAmount: row.toAmount, dateRecord: new Date(row.recordAt),
      });
    }
  }
  await syncQueueLocalQuery.updateSyncQueueItem({
    recordId: 'p38-transfer', tableName: TRANSACTIONS, action: SyncQueueAction.CREATE,
    payload: { accountId: first, toAccountId: second, amount: -20, toAmount: 20, fee: 2 },
  });
  useAuthStore.getState().setOnboarding({ userId: owner, isCompleted: true });
  useAuthStore.getState().setLocalData({ userId: owner, isReady: true });
  useSettingsStore.setState({ ownerId: owner });
  const homeWidgetOrder = useSettingsStore.getState().settings.appearance.homeWidgetOrder;
  useSettingsStore.getState().updateSettings({
    config: { hideBalance: true },
    appearance: { auto: false, darkMode: true, homeWidgetOrder: widgets.map((key) => homeWidgetOrder.find((widget) => widget.key === key)) },
  });
  useAccountStore.getState().updateAccountStatement({ [second]: { statementDate: 10, paymentDate: 15 } });
  useCategoryStore.getState().setLendBorrowData({ [lend]: 'LEND' });
}

function verifyStores() {
  const read = (key) => {
    const envelope = JSON.parse(storageService.getItem(key));
    check(envelope.version === 1, 'MMKV persistence version');
    return envelope.state;
  };
  const auth = read(MMKV_KEY.AUTH);
  const settings = read(MMKV_KEY.SETTINGS);
  const accounts = read(MMKV_KEY.ACCOUNTS);
  const categories = read(MMKV_KEY.CATEGORIES);
  check(auth.localData.userId === owner && auth.localData.isReady && !auth.localData.cleanupPending &&
    !auth.localData.dataCleared && auth.onboarding.userId === owner && auth.onboarding.isCompleted &&
    !Object.hasOwn(auth, 'status'), 'Synthetic Auth metadata');
  check(settings.ownerId === owner && settings.settings.config.hideBalance &&
    settings.settings.appearance.darkMode && !settings.settings.appearance.auto &&
    settings.settings.appearance.homeWidgetOrder.map((widget) => widget.key).join(',') === widgets.join(',') &&
    !Object.hasOwn(settings.settings.security, 'pinCode'), 'Settings markers');
  check(accounts.accountStatementInfo[second]?.statementDate === 10 &&
    accounts.accountStatementInfo[second]?.paymentDate === 15, 'Account statement markers');
  check(categories.lendBorrowData[lend] === 'LEND', 'Category mapping marker');
  check(useAuthStore.getState().localData.userId === owner &&
    useSettingsStore.getState().settings.config.hideBalance &&
    useAccountStore.getState().accountStatementInfo[second].paymentDate === 15 &&
    useCategoryStore.getState().lendBorrowData[lend] === 'LEND', 'Hydrated native stores');
}

async function reportProbe() {
  check(new Date().toISOString().slice(0, 7) === '2026-12', 'Fixture dashboard month no longer current');
  const [functional, repository] = await Promise.all([
    functionalReport.getExpenseIncomeInRangeDate('month'), reportLocalQuery.getExpenseIncomeInRangeDate('month'),
  ]);
  const dashboard = [functional, repository].map(({ totalAmount, categoryGroup }) => [
    totalAmount[0].income, totalAmount[0].expense,
    categoryGroup.find((row) => row.categoryParentId === spend)?.expense,
  ]);
  async function debt(query, relatedPerson) {
    try {
      const rows = await query({ relatedPerson, type: TRANSACTION_CATEGORY_TYPE.EXPENSE });
      return rows.map(({ id, amount }) => [id, amount]);
    } catch {
      return 'error';
    }
  }
  const debtResults = [
    await debt(functionalReport.queryGetDebtLoanDetailByPerson, person),
    await debt(reportLocalQuery.queryGetDebtLoanDetailByPerson.bind(reportLocalQuery), person),
  ];
  const emptyResults = [
    await debt(functionalReport.queryGetDebtLoanDetailByPerson, 'Synthetic missing person'),
    await debt(reportLocalQuery.queryGetDebtLoanDetailByPerson.bind(reportLocalQuery), 'Synthetic missing person'),
  ];
  check(emptyResults.every((rows) => Array.isArray(rows) && rows.length === 0), 'Empty debt detail');
  const displayTotals = JSON.stringify(dashboard);
  const expectedTotals = role === 'B' ? [40, 52, 37] :
    fixtureKind === 'explicit-zero' ? [40, 45, 30] : [null, null, undefined];
  check(dashboard.every((totals) => JSON.stringify(totals) === JSON.stringify(expectedTotals)),
    `Observed dashboard totals: ${displayTotals}`);
  check(role === 'B' ? debtResults.every((value) => value === 'error') :
    debtResults.every((rows) => JSON.stringify(rows) === '[["p38-lend",-10]]'), 'Observed apostrophe-name outcome');
  return [`Report ${role}: ${displayTotals}`, role === 'B' ? 'Debt detail: baseline errors' : 'Debt detail: both queries pass'];
}

async function exercise() {
  check(role === 'B' || role === 'C', 'Missing probe role');
  check(fixtureKind === 'legacy-null' || fixtureKind === 'explicit-zero', 'Missing probe variant');
  check(database.adapter.underlyingAdapter._dispatcherType === 'jsi', 'Native JSI');
  check(database.schema.version === 1 && Object.keys(database.schema.tables).length === 7, 'Database contract');
  const accounts = database.get(ACCOUNTS);
  const found = await accounts.query().fetchCount();
  if (!found) {
    check(role === 'B', 'Candidate cannot seed missing data');
    await seed();
  }
  check(await accounts.query().fetchCount() === 2, 'Two synthetic accounts');
  check((await accounts.find(first)).currency === 'VND' && (await accounts.find(second)).currency === 'VND', 'Fixture account currencies');
  const balances = [
    (await balanceLocalQuery.getCurrentAccountBalance(first)).closingAmount,
    (await balanceLocalQuery.getCurrentAccountBalance(second)).closingAmount,
  ];
  check(balances[0] === 98 && balances[1] === 290, 'Account totals');
  const pending = await database.get(SYNC_QUEUE).query().fetch();
  check(pending.length === 1 && pending[0].recordId === 'p38-transfer' && pending[0].tableName === TRANSACTIONS &&
    pending[0].action === SyncQueueAction.CREATE, 'Pending queue');
  check(await database.get(BALANCE).query().fetchCount() === 9, 'Two opening and seven movement rows');
  verifyStores();
  return [
    'PASS PHASE38 PROBE', found ? 'Existing fixture read' : 'Seeded baseline',
    'JSI 7 tables', 'VND balances 98 / 290', 'MMKV 4 v1, queue 1',
    ...await reportProbe(),
  ];
}

function Probe() {
  const [rows, setRows] = useState(['Running isolated QA probe']);
  useEffect(() => { exercise().then(setRows, (error) => setRows(['FAIL PHASE38 PROBE', String(error.message)])); }, []);
  return (
    <View style={{ padding: 25, paddingTop: 100, flex: 1, backgroundColor: 'white' }}>
      {rows.map((line) => <Text key={line} style={{ fontSize: 22, color: 'black' }}>{line}</Text>)}
    </View>
  );
}

AppRegistry.registerComponent('moneykeeper', () => Probe);
