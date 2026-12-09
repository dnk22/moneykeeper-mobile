import React, { useEffect, useState } from 'react';
import { AppRegistry, Text, View } from 'react-native';
import { database } from './src/core/database';
import { ACCOUNTS, TRANSACTIONS, TRANSACTION_CATEGORY } from './src/core/database/constants';
import { SyncQueueAction } from './src/core/database/models/syncQueue.model';
import { syncQueueLocalQuery } from './src/core/sync/repositories/local/sync-queue.repository';
import { storageService } from './src/core/storage';
import { MMKV_KEY } from './src/core/storage/const';
import { useSettingsStore } from './src/modules/settings/store';
import { useAccountStore } from './src/modules/account/store';
import { accountLocalQuery } from './src/modules/account/repositories/local';
import { transactionLocalQuery } from './src/modules/transaction/repositories/local';
import { balanceLocalQuery } from './src/modules/balance/repositories/local';
import { TRANSACTION_TYPE } from './src/modules/transaction/constants';

const marker = 'phase34-disposable-fixture';
const at = Date.UTC(2024, 0, 10, 12);
const backdated = Date.UTC(2024, 0, 3, 12);
function check(ok, label) {
  if (!ok) throw new Error(label);
}
async function exercise() {
  check(database.adapter.underlyingAdapter._dispatcherType === 'jsi', 'Actual JSI');
  check(Object.keys(database.schema.tables).length === 7, 'Seven tables');
  const accounts = await accountLocalQuery.getAccounts();
  if (!accounts.length) {
    check(await database.get(ACCOUNTS).query().fetchCount() === 0, 'Dedicated empty fixture');
    const first = await accountLocalQuery.addAccount({ accountName: marker, initialAmount: 1000, currency: 'VND', isActive: true });
    const peer = await accountLocalQuery.addAccount({ accountName: 'Fixture Peer', initialAmount: 500, currency: 'VND', isActive: true });
    await balanceLocalQuery.addNewBalance({ accountId: first.id, openAmount: 1000, closingAmount: 1000 });
    await balanceLocalQuery.addNewBalance({ accountId: peer.id, openAmount: 500, closingAmount: 500 });
    const edit = await accountLocalQuery.updateAccount({ id: first.id, accountData: { initialAmount: 1100 } });
    check(edit.isInitialAmountChanged, 'Account edit amount changed');
    await balanceLocalQuery.updateBalance({ accountId: first.id, openAmount: 1100, closingAmount: 1100 });
    const categories = database.get(TRANSACTION_CATEGORY);
    await database.write(async () => {
      for (const id of ['qa34-food', 'qa34-peer']) {
        await categories.create((row) => { row._raw.id = id; row.categoryName = id; });
      }
    });
    const expense = await transactionLocalQuery.addNewTransaction({
      accountId: first.id, amount: -75, transactionType: TRANSACTION_TYPE.EXPENSE,
      categoryId: 'qa34-food', recordAt: new Date(at),
    });
    await balanceLocalQuery.addNewBalance({ accountId: first.id, transactionId: expense.id, movementAmount: -75, dateRecord: new Date(at) });
    const income = await transactionLocalQuery.addNewTransaction({
      accountId: first.id, amount: 50, transactionType: TRANSACTION_TYPE.INCOME,
      categoryId: 'qa34-food', recordAt: new Date(backdated),
    });
    await balanceLocalQuery.addNewBalance({ accountId: first.id, transactionId: income.id, movementAmount: 50, dateRecord: new Date(backdated) });
    const transfer = await transactionLocalQuery.addNewTransaction({
      accountId: first.id, toAccountId: peer.id, amount: -100, toAmount: 100, fee: 5,
      transactionType: TRANSACTION_TYPE.TRANSFER, recordAt: new Date(at),
    });
    await balanceLocalQuery.addNewBalance({ accountId: first.id, transactionId: transfer.id, movementAmount: -100, dateRecord: new Date(at) });
    await balanceLocalQuery.addNewBalance({ accountId: peer.id, transactionId: transfer.id, movementAmount: 100, dateRecord: new Date(at) });
    const updated = await transactionLocalQuery.updateTransaction({
      id: expense.id,
      data: { accountId: peer.id, categoryId: 'qa34-peer', amount: -80, recordAt: new Date(at + 1) },
    });
    check(updated.isUpdateBalance && updated.prevTransaction.accountId === first.id, 'Changed transaction contract');
    await balanceLocalQuery.updateBalance({ accountId: first.id, newAccountId: peer.id, transactionId: expense.id, movementAmount: -80, dateRecord: new Date(at + 1) });
    await balanceLocalQuery.calculateBalanceAccountByDate({ accountId: first.id, date: at });
    const temp = await transactionLocalQuery.addNewTransaction({ accountId: first.id, amount: -1, recordAt: new Date(at + 2) });
    await balanceLocalQuery.addNewBalance({ accountId: first.id, transactionId: temp.id, movementAmount: -1, dateRecord: new Date(at + 2) });
    await transactionLocalQuery.softDeleteTransactionById(temp.id);
    await balanceLocalQuery.deleteBalance({ accountId: first.id, transactionId: temp.id });
    const queue = await syncQueueLocalQuery.updateSyncQueueItem({
      tableName: TRANSACTIONS, recordId: transfer.id, action: SyncQueueAction.CREATE,
      payload: { amount: -100, toAmount: 100, fee: 5 },
    });
    const pending = await syncQueueLocalQuery.updateSyncQueueItem({
      tableName: TRANSACTIONS, recordId: transfer.id, action: SyncQueueAction.UPDATE,
      payload: { amount: -100, toAmount: 100, fee: 5 },
    });
    check(queue.id === pending.id, 'Queue identity');
    useSettingsStore.setState({ ownerId: marker });
    useSettingsStore.getState().updateSettings({ config: { hideBalance: true } });
    useAccountStore.getState().updateAccountStatement({ [peer.id]: { statementDate: 10, paymentDate: 15 } });
    storageService.setItem(MMKV_KEY.LEGACY_LEND_BORROW_ID, marker);
  }

  const currentAccounts = await accountLocalQuery.getAccounts();
  const first = currentAccounts.find((item) => item.accountName === marker);
  const peer = currentAccounts.find((item) => item.accountName === 'Fixture Peer');
  check(currentAccounts.length === 2 && first && peer, 'Fixture account identity');
  const firstBalance = await balanceLocalQuery.getCurrentAccountBalance(first.id);
  const peerBalance = await balanceLocalQuery.getCurrentAccountBalance(peer.id);
  const days = await transactionLocalQuery.getUniqueTransactionDates(first.id);
  check(days.map((item) => item.date).join(',') === '2024-01-10,2024-01-03', 'UTC dates after soft delete');
  const categoryRows = await database.get(TRANSACTION_CATEGORY).query().fetch();
  check(categoryRows.find((row) => row.id === 'qa34-food').useCount === 2, 'Old category usage');
  check(categoryRows.find((row) => row.id === 'qa34-peer').useCount === 1, 'New category usage');
  check(useSettingsStore.getState().ownerId === marker && useSettingsStore.getState().settings.config.hideBalance, 'Settings hydration');
  check(useAccountStore.getState().accountStatementInfo[peer.id]?.paymentDate === 15, 'Account statement hydration');
  check(storageService.getItem(MMKV_KEY.LEGACY_LEND_BORROW_ID) === marker, 'Legacy marker');
  return [
    'PASS FINANCE', accounts.length ? 'Existing fixture read' : 'Seeded baseline',
    'JSI 7 tables', 'Balances ' + firstBalance.closingAmount + ' / ' + peerBalance.closingAmount,
    'Category counts 2 / 1', 'History dates 2', 'Settings and account store',
  ];
}

function Probe() {
  const [rows, setRows] = useState(['Checking fixture']);
  useEffect(() => {
    exercise().then(setRows).catch((error) => setRows(['FAIL FINANCE', String(error.message)]));
  }, []);
  return (
    <View style={{ padding: 25, paddingTop: 100, flex: 1, backgroundColor: 'white' }}>
      {rows.map((line) => <Text key={line} style={{ color: 'black', fontSize: 22 }}>{line}</Text>)}
    </View>
  );
}
AppRegistry.registerComponent('moneykeeper', () => Probe);
