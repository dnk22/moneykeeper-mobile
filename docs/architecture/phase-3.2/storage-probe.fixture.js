import React, { useEffect, useState } from 'react';
import { AppRegistry, Text, View } from 'react-native';
import { database } from './src/core/database/index';
import { ACCOUNTS, BALANCE, SYNC_QUEUE, TRANSACTIONS } from './src/core/database/constants';
import { SyncQueueAction } from './src/core/database/models/syncQueue.model';
import { syncQueueLocalQuery, SyncQueueLocalDataSource } from './src/core/sync/repositories/local/sync-queue.repository';
import { storageService } from './src/core/storage';
import { MMKV_KEY } from './src/core/storage/const';
import { zustandStorage } from './src/core/storage/zustand.adapter';
import { useSettingsStore } from './src/features/Settings/store/settings.store';
import { useAuthStore } from './src/features/Auth/store/auth.store';
import { useAccountStore } from './src/features/account/store/account.store';
import { useCategoryStore } from './src/features/transaction/TransactionCategory/store/category.store';

const uid = 'phase32-fixture-owner';
const accountIds = ['p32-account-a', 'p32-account-b'];
const transactionIds = ['p32-transaction-a', 'p32-transaction-b'];
const tables = {
  account: 'AccountModel', finance_transaction: 'TransactionModel',
  transaction_category: 'CategoriesModel', bank: 'BankModel',
  contact: 'ContactModel', balance: 'BalanceModel', sync_queue: 'SyncQueueModel',
};
const expectation = (ok, label) => { if (!ok) throw new Error(label); };

async function exercise() {
  const adapter = database.adapter.underlyingAdapter;
  expectation(adapter._dispatcherType === 'jsi', 'dispatcher');
  expectation(database.schema.version === 1, 'schema version');
  expectation(Object.keys(database.schema.tables).length === 7, 'model count');
  for (const [table, model] of Object.entries(tables)) {
    expectation(database.get(table).modelClass.name === model, 'registry ' + table);
    await database.get(table).query().fetchCount();
  }
  expectation(SyncQueueLocalDataSource.getInstance() === syncQueueLocalQuery, 'queue singleton');
  const accounts = database.get(ACCOUNTS);
  const transactions = database.get(TRANSACTIONS);
  const balances = database.get(BALANCE);
  const queue = database.get(SYNC_QUEUE);
  const before = await accounts.query().fetchCount();
  const stores = [useSettingsStore, useAuthStore, useAccountStore, useCategoryStore];
  expectation(stores.every((store) => store.persist.hasHydrated()), 'storage hydration');
  if (before === 0) {
    const counts = [];
    const subscription = accounts.query().observeCount(false).subscribe((count) => counts.push(count));
    try {
      await database.write(async () => {
        const records = accountIds.map((id, index) => accounts.prepareCreate((row) => {
          row._raw.id = id;
          row.accountName = 'Synthetic ' + (index + 1);
          row.initialAmount = [125, 275][index];
          row.currency = 'VND';
        }));
        const payments = transactionIds.map((id, index) => transactions.prepareCreate((row) => {
          row._raw.id = id;
          row.accountId = accountIds[index];
          row.amount = [30, 40][index];
          row.closingAmount = [155, 315][index];
          row.recordAt = new Date(1700000000000 + index * 86400000);
        }));
        const balance = balances.prepareCreate((row) => {
          row._raw.id = 'p32-balance';
          row.accountId = accountIds[0];
          row.transactionId = transactionIds[0];
          row.openAmount = 125;
          row.movementAmount = 30;
          row.closingAmount = 155;
          row.dateRecord = new Date(1700000000000);
        });
        await database.batch(...records, ...payments, balance);
      });
      expectation(counts.includes(2), 'reactive count');
    } finally {
      subscription.unsubscribe();
    }

    const queued = await syncQueueLocalQuery.updateSyncQueueItem({
      recordId: transactionIds[0], tableName: TRANSACTIONS,
      action: SyncQueueAction.CREATE, payload: { amount: 20, currency: 'VND' },
    });
    const updated = await syncQueueLocalQuery.updateSyncQueueItem({
      recordId: transactionIds[0], tableName: TRANSACTIONS,
      action: SyncQueueAction.UPDATE, payload: { amount: 30, currency: 'VND' },
    });
    expectation(queued.id === updated.id, 'queue upsert identity');
    useSettingsStore.setState({ ownerId: uid });
    useSettingsStore.getState().updateSettings({ config: { hideBalance: true }, security: { pinCode: '2468' } });
    useAuthStore.getState().setOnboarding({ userId: uid, isCompleted: true });
    useAuthStore.getState().setLocalData({ userId: uid, isReady: true });
    useAccountStore.getState().updateAccountStatement({ [accountIds[0]]: { statementDate: 5, paymentDate: 10 } });
    useCategoryStore.getState().setLendBorrowData({ 'p32-category': 'Synthetic' });
    storageService.setItem(MMKV_KEY.LEGACY_LEND_BORROW_ID, 'p32-legacy-marker');
  } else {
    expectation(before === 2, 'existing rows');
    expectation(useSettingsStore.getState().settings.security.pinCode === '', 'PIN excluded on hydrate');
  }

  const observed = [];
  const subscription = accounts.query().observeCount(false).subscribe((count) => observed.push(count));
  try {
    await database.write(async () => {
      const row = await accounts.create((item) => {
        item._raw.id = 'p32-temporary';
        item.accountName = 'Temporary';
        item.initialAmount = 1;
        item.currency = 'VND';
      });
      await row.update((item) => { item.initialAmount = 2; });
      expectation((await accounts.find(row.id)).initialAmount === 2, 'temporary update');
      await row.destroyPermanently();
    });
    expectation(observed.includes(3) && observed.at(-1) === 2, 'reactive CRUD');
  } finally {
    subscription.unsubscribe();
  }
  const temporary = await syncQueueLocalQuery.updateSyncQueueItem({
    recordId: 'p32-queue-temp', tableName: TRANSACTIONS,
    action: SyncQueueAction.DELETE, payload: { temporary: true },
  });
  expectation((await syncQueueLocalQuery.getSyncQueueItemById(temporary.id))?.id === temporary.id, 'queue read');
  await syncQueueLocalQuery.removeSyncQueueItem(temporary.id);
  expectation(await syncQueueLocalQuery.getSyncQueueItemById(temporary.id) === null, 'queue remove');

  const rows = await accounts.query().fetch();
  const payments = await transactions.query().fetch();
  const balance = await balances.find('p32-balance');
  const pending = await queue.query().fetch();
  expectation(rows.length === 2 && rows.every((row) => accountIds.includes(row.id) && row.currency === 'VND'), 'account keys');
  expectation(rows.reduce((sum, row) => sum + row.initialAmount, 0) === 400, 'account total');
  expectation(payments.length === 2 && payments.every((row) => row.accountId === accountIds[transactionIds.indexOf(row.id)]), 'transaction links');
  expectation(payments.reduce((sum, row) => sum + row.amount, 0) === 70, 'transaction total');
  expectation(balance.closingAmount === 155 && balance.accountId === accountIds[0] && balance.transactionId === transactionIds[0], 'balance links');
  expectation(pending.length === 1 && pending[0].action === SyncQueueAction.UPDATE &&
    pending[0].recordId === transactionIds[0] && pending[0].payload === '{"amount":30,"currency":"VND"}', 'pending queue');
  for (const key of [MMKV_KEY.SETTINGS, MMKV_KEY.AUTH, MMKV_KEY.ACCOUNTS, MMKV_KEY.CATEGORIES]) {
    const raw = zustandStorage.getItem(key);
    expectation(raw === storageService.getItem(key) && JSON.parse(raw).version === 1, 'persist version or adapter');
  }
  const settings = JSON.parse(storageService.getItem(MMKV_KEY.SETTINGS)).state;
  const auth = JSON.parse(storageService.getItem(MMKV_KEY.AUTH)).state;
  expectation(settings.ownerId === uid && settings.settings.config.hideBalance &&
    !Object.hasOwn(settings.settings.security, 'pinCode'), 'settings owner or PIN');
  expectation(auth.localData.userId === uid && auth.localData.isReady &&
    !Object.hasOwn(auth, 'status') && !Object.hasOwn(auth, 'userId'), 'auth metadata');
  expectation(useSettingsStore.getState().ownerId === uid &&
    useSettingsStore.getState().settings.config.hideBalance, 'hydrated settings');
  expectation(useAuthStore.getState().onboarding?.userId === uid, 'hydrated auth');
  expectation(useAccountStore.getState().accountStatementInfo[accountIds[0]].paymentDate === 10, 'hydrated account');
  expectation(useCategoryStore.getState().lendBorrowData['p32-category'] === 'Synthetic', 'hydrated category');
  expectation(storageService.getItem(MMKV_KEY.LEGACY_LEND_BORROW_ID) === 'p32-legacy-marker', 'legacy marker');

  return ['PASS STORAGE', before === 0 ? 'Seeded baseline' : 'Existing fixture read',
    'JSI 7 models', 'Accounts 2 VND 400', 'Transactions 2 VND 70', 'Balance VND 155',
    'Queue 1 pending', 'MMKV 4 stores v1'];
}

function Probe() {
  const [result, setResult] = useState(['Running storage fixture']);
  useEffect(() => {
    exercise().then(setResult).catch((error) => setResult(['FAIL STORAGE', String(error.message)]));
  }, []);
  return (
    <View style={{ padding: 25, paddingTop: 100, flex: 1, backgroundColor: 'white' }}>
      {result.map((line) => <Text key={line} style={{ fontSize: 24, color: 'black' }}>{line}</Text>)}
    </View>
  );
}
AppRegistry.registerComponent('moneykeeper', () => Probe);
