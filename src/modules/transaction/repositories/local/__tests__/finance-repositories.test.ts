import { open } from '@op-engineering/op-sqlite';
import {
  closeDatabase,
  initializeDatabase,
  withDatabaseTransaction,
} from 'core/database/client/database.client';
import { createNodeSQLiteDriver } from 'core/database/test-support/node-sqlite.driver';
import {
  accountLocalQuery,
  upsertBootstrapAccount,
} from 'modules/account/repositories/local/account.repository';
import type { TAccount } from 'modules/account/types';
import { balanceLocalQuery } from 'modules/balance/repositories/local';
import { TRANSACTION_TYPE } from '../../../constants/transaction.constants';
import type { TTransactions } from '../../../types/transaction.types';
import { transactionLocalQuery, upsertBootstrapTransaction } from '../transaction.repository';

jest.mock('@op-engineering/op-sqlite', () => ({ open: jest.fn() }));

const wallet = "wallet-'1";
const otherWallet = 'wallet-2';
const midnight = Date.parse('2026-11-05T00:00:00.000Z');

const account = (id: string, accountName: string): TAccount => ({
  id,
  accountName,
  accountLogo: 'wallet',
  accountTypeId: 1,
  initialAmount: 100.125,
  isActive: true,
  sortOrder: 1,
});

const transaction = (id: string, values: Partial<TTransactions> = {}): TTransactions => ({
  id,
  amount: -10.25,
  toAmount: 0,
  transactionType: TRANSACTION_TYPE.EXPENSE,
  closingAmount: 0,
  categoryId: '',
  recordAt: midnight,
  accountId: wallet,
  toAccountId: '',
  ...values,
});

beforeEach(async () => {
  jest
    .mocked(open)
    .mockImplementation(() =>
      Object.assign(Object.create(null), createNodeSQLiteDriver(':memory:')),
    );
  await initializeDatabase();
});

afterEach(async () => {
  await closeDatabase();
});

test('account projections, quote/wildcard search, soft delete and balance lookup retain legacy behavior', async () => {
  await withDatabaseTransaction(async (db) => {
    await upsertBootstrapAccount(db, account(wallet, "O'Neil wallet"));
    await upsertBootstrapAccount(db, {
      ...account(otherWallet, 'O%Neil secondary'),
      isActive: false,
    });
  });
  await balanceLocalQuery.addNewBalance({ accountId: wallet, closingAmount: 100.125 });
  const accounts = await accountLocalQuery.getAccounts({ text: 'O_Neil' });
  expect(accounts.map(({ id }) => id).sort()).toEqual([wallet, otherWallet].sort());
  expect(accounts.find(({ id }) => id === wallet)).toEqual({
    id: wallet,
    accountName: "O'Neil wallet",
    accountLogo: 'wallet',
    accountTypeId: 1,
    isActive: 1,
    sortOrder: 1,
    _status: 'created',
    closingAmount: 100.125,
  });
  expect(await accountLocalQuery.getAccounts({ excludeId: wallet, isInActive: true })).toEqual([
    expect.objectContaining({ id: otherWallet, isActive: 0, closingAmount: null }),
  ]);
  const explicit = await accountLocalQuery.getAccountById(wallet, ['accountLogo', 'accountName']);
  expect(explicit).toEqual({ accountLogo: 'wallet', accountName: "O'Neil wallet" });
  await accountLocalQuery.deleteAccountById(wallet);
  expect(await accountLocalQuery.getAccountById(wallet)).toBeUndefined();
  expect(await balanceLocalQuery.getCurrentAccountBalance(wallet)).toBeUndefined();
});

test('backdated inserts, balance reassignment and delete recalculate the same running totals', async () => {
  await balanceLocalQuery.addNewBalance({
    accountId: wallet,
    openAmount: 100.125,
    closingAmount: 100.125,
  });
  await balanceLocalQuery.addNewBalance({ accountId: otherWallet, closingAmount: 10.5 });
  await balanceLocalQuery.addNewBalance({
    accountId: wallet,
    transactionId: 'later',
    dateRecord: midnight + 86_400_000,
    movementAmount: 20.25,
  });
  await balanceLocalQuery.addNewBalance({
    accountId: wallet,
    transactionId: 'earlier',
    dateRecord: midnight,
    movementAmount: -5.125,
  });
  expect(await balanceLocalQuery.getCurrentAccountBalance(wallet)).toEqual({
    closingAmount: 115.25,
    dateRecord: midnight + 86_400_000,
  });
  await balanceLocalQuery.updateBalance({
    accountId: wallet,
    newAccountId: otherWallet,
    transactionId: 'earlier',
    dateRecord: midnight,
    movementAmount: -5.125,
  });
  await balanceLocalQuery.calculateBalanceAccountByDate({ accountId: wallet, date: midnight });
  expect((await balanceLocalQuery.getCurrentAccountBalance(wallet))?.closingAmount).toBe(120.375);
  expect((await balanceLocalQuery.getCurrentAccountBalance(otherWallet))?.closingAmount).toBe(
    5.375,
  );
  await balanceLocalQuery.deleteBalance({ accountId: otherWallet, transactionId: 'earlier' });
  expect(await balanceLocalQuery.getCurrentAccountBalance(otherWallet)).toEqual({
    closingAmount: 10.5,
    dateRecord: null,
  });
});

test('UTC boundaries, equal timestamps, null joins and exclusion projections are unchanged', async () => {
  await withDatabaseTransaction(async (db) => {
    await upsertBootstrapAccount(db, account(wallet, "O'Neil"));
    await upsertBootstrapAccount(db, account(otherWallet, 'Other'));
    await upsertBootstrapTransaction(db, transaction('before', { recordAt: midnight - 1 }));
    await upsertBootstrapTransaction(db, transaction('first', { excludeReport: 0 }));
    await upsertBootstrapTransaction(db, transaction('second', { excludeReport: null }));
    await upsertBootstrapTransaction(db, transaction('after', { recordAt: midnight + 86_400_000 }));
  });
  await balanceLocalQuery.addNewBalance({
    accountId: wallet,
    transactionId: 'first',
    dateRecord: midnight,
    movementAmount: -11.5,
  });
  await balanceLocalQuery.addNewBalance({
    accountId: wallet,
    transactionId: 'second',
    dateRecord: midnight,
    movementAmount: -12.25,
  });
  const day = await transactionLocalQuery.getTransactionsListByDate({
    date: '2026-11-05',
    accountId: wallet,
  });
  expect(day.map(({ id, amount }) => ({ id, amount }))).toEqual([
    { id: 'second', amount: -12.25 },
    { id: 'first', amount: -11.5 },
  ]);
  expect((await transactionLocalQuery.getTransactionById('first'))?.excludeReport).toBe(0);
  expect((await transactionLocalQuery.getTransactionById('second'))?.excludeReport).toBeNull();
  expect((await transactionLocalQuery.getRecentTransactions(1))[0]).toMatchObject({
    id: 'after',
    categoryName: null,
    closingAmount: null,
    amount: null,
  });
  const date = new Date(midnight);
  expect(
    await transactionLocalQuery.getTransactionsListByMonth({
      accountId: wallet,
      startDate: date,
      endDate: date,
      getAll: 'true',
    }),
  ).toEqual(day);
  expect(await transactionLocalQuery.getTransactionsListByMonth({ accountId: 'none' })).toEqual([]);
});

test('transfer write payload, both movement legs and active-only cleanup', async () => {
  await withDatabaseTransaction(async (db) => {
    await upsertBootstrapAccount(db, account(wallet, 'From'));
    await upsertBootstrapAccount(db, account(otherWallet, 'To'));
  });
  const transfer = await transactionLocalQuery.addNewTransaction(
    transaction('', {
      transactionType: TRANSACTION_TYPE.TRANSFER,
      toAccountId: otherWallet,
      toAmount: 10.25,
      fee: 0.125,
    }),
  );
  expect(transfer.id).toMatch(/^[a-zA-Z0-9]{16}$/);
  expect(transfer.syncPayload).toMatchObject({
    amount: -10.25,
    toAmount: 10.25,
    fee: 0.125,
    recordAt: midnight,
    excludeReport: null,
    _status: 'created',
    _changed: '',
  });
  await balanceLocalQuery.addNewBalance({
    accountId: wallet,
    transactionId: transfer.id,
    dateRecord: midnight,
    movementAmount: transfer.amount,
  });
  await balanceLocalQuery.addNewBalance({
    accountId: otherWallet,
    transactionId: transfer.id,
    dateRecord: midnight,
    movementAmount: transfer.toAmount,
  });
  expect(
    (
      await transactionLocalQuery.getTransactionsListByDate({
        date: '2026-11-05',
        accountId: wallet,
      })
    )[0],
  ).toMatchObject({
    amount: -10.25,
    accountName: 'To',
  });
  expect(
    (
      await transactionLocalQuery.getTransactionsListByDate({
        date: '2026-11-05',
        accountId: otherWallet,
      })
    )[0],
  ).toMatchObject({
    amount: 10.25,
    accountName: 'From',
  });
  expect((await transactionLocalQuery.clearTransactionsForAccount(wallet)).transactionIds).toEqual([
    transfer.id,
  ]);
  expect(await transactionLocalQuery.getTransactionById(transfer.id)).toBeNull();
  expect(await balanceLocalQuery.getCurrentAccountBalance(otherWallet)).toBeUndefined();
});

test('a tombstone changes status only and hides the row from history', async () => {
  const row = await transactionLocalQuery.addNewTransaction(
    transaction('', { excludeReport: true }),
  );
  const deleted = await transactionLocalQuery.softDeleteTransactionById(row.id);
  expect(deleted.syncPayload).toEqual({ ...row.syncPayload, _status: 'deleted' });
  expect(await transactionLocalQuery.getTransactionById(row.id)).toBeNull();
  expect(await transactionLocalQuery.getRecentTransactions(10)).toEqual([]);
});
