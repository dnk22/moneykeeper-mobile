import { ACCOUNTS, TRANSACTIONS } from 'core/database/constants';
import { SyncQueueAction } from 'core/sync/sync-queue.types';
import { syncQueueLocalQuery } from 'core/sync/repositories/local/sync-queue.repository';
import { accountLocalQuery } from 'modules/account/repositories/local';
import { transactionLocalQuery } from 'modules/transaction/repositories/local';
import { balanceLocalQuery } from 'modules/balance/repositories/local';
import type { TAccount } from 'modules/account/types';
import type { TTransactions } from 'modules/transaction/types';
import { changeAccountStatusById, requestUpdateAccount } from 'modules/account/services';
import { requestDeleteAccount } from 'app/workflows/delete-account.workflow';
import { deleteTransactionById, updateTransaction, updateTransactionTransfer } from 'modules/transaction/services';
import { accountsFb } from 'modules/account/repositories/remote';
import { transactionsFb } from 'modules/transaction/repositories/remote';
import { addStatementDates, generateMonthlyStatements, groupTransactionsByDay } from 'modules/transaction/utils';
import { groupAccountDataByKey } from 'modules/account/utils';
import { MAP_LEND_BORROW, TRANSACTION_TYPE } from 'modules/transaction/constants';

jest.mock('modules/account/repositories/local/account.repository', () => ({
  accountLocalQuery: {
    addAccount: jest.fn(), updateAccount: jest.fn(), changeAccountStatusById: jest.fn(), deleteAccountById: jest.fn(),
  },
}));
jest.mock('modules/transaction/repositories/local/transaction.repository', () => ({
  transactionLocalQuery: {
    addNewTransaction: jest.fn(), updateTransaction: jest.fn(), softDeleteTransactionById: jest.fn(), clearTransactionsForAccount: jest.fn(),
  },
}));
jest.mock('modules/balance/repositories/local', () => ({
  balanceLocalQuery: {
    addNewBalance: jest.fn(), updateBalance: jest.fn(), calculateBalanceAccountByDate: jest.fn(), deleteBalance: jest.fn(),
  },
}));
jest.mock('modules/account/repositories/remote/account.repository', () => ({
  accountsFb: { addNewAccount: jest.fn(), updateAccount: jest.fn(), deleteAccountById: jest.fn() },
}));
jest.mock('modules/transaction/repositories/remote/transaction.repository', () => ({
  transactionsFb: {
    addNewTransaction: jest.fn(), updateTransaction: jest.fn(), deleteTransactionById: jest.fn(), deleteTransactions: jest.fn(),
  },
}));
jest.mock('core/sync/repositories/local/sync-queue.repository', () => ({
  syncQueueLocalQuery: { updateSyncQueueItem: jest.fn() },
}));

const when = (method: unknown) => method as jest.Mock;
const at = Date.UTC(2024, 0, 10, 12);
const prior = Date.UTC(2024, 0, 3, 12);
const accountInput = {
  id: '', accountName: 'Fixture', initialAmount: 100, accountTypeId: 1, isActive: true,
  userId: 'fixture-owner', accountLogo: '', sortOrder: 1, isCCReminder: false,
  creditCardStatementDay: 0, creditCardDayAfterStatement: 0,
} satisfies TAccount;
const account = { ...accountInput, id: 'account-a' };
const rawAccount = { id: account.id, initialAmount: 100 };
const accountModel = { ...account, syncPayload: rawAccount };
const transactionInput: TTransactions = {
  id: '', amount: '1,250', toAmount: 0, transactionType: TRANSACTION_TYPE.EXPENSE,
  closingAmount: 0, categoryId: 'new-category', recordAt: at, accountId: account.id, toAccountId: '',
};
const rawTransaction = { id: 'tx', categoryId: 'new-category' };
const tx = { ...transactionInput, id: 'tx', amount: -1250, syncPayload: rawTransaction };
const failure = new Error('fixture rejection');

function order(...methods: unknown[]) {
  const positions = methods.map((method) => when(method).mock.invocationCallOrder[0]);
  expect(positions).not.toContain(undefined);
  expect(positions).toEqual([...positions].sort((a, b) => a - b));
}

beforeEach(() => {
  jest.resetAllMocks();
  for (const owner of [accountsFb, transactionsFb, syncQueueLocalQuery]) {
    Object.values(owner).forEach((method) => when(method).mockResolvedValue(undefined));
  }
});

test('creates an account, awaits its cloud fallback, then writes its initial balance', async () => {
  when(accountLocalQuery.addAccount).mockResolvedValue(accountModel);
  when(accountsFb.addNewAccount).mockRejectedValue(failure);
  await expect(requestUpdateAccount(accountInput)).resolves.toBeUndefined();
  order(accountLocalQuery.addAccount, accountsFb.addNewAccount, syncQueueLocalQuery.updateSyncQueueItem, balanceLocalQuery.addNewBalance);
  expect(accountsFb.addNewAccount).toHaveBeenCalledWith({ account: rawAccount });
  expect(syncQueueLocalQuery.updateSyncQueueItem).toHaveBeenCalledWith({
    recordId: account.id, tableName: ACCOUNTS, action: SyncQueueAction.CREATE, payload: rawAccount,
  });
  expect(balanceLocalQuery.addNewBalance).toHaveBeenCalledWith({ accountId: account.id, openAmount: 100, closingAmount: 100 });
});

test.each([true, false])('account update follows changed initial amount flag %s', async (changed) => {
  when(accountLocalQuery.updateAccount).mockResolvedValue({ isInitialAmountChanged: changed, updatedAccount: accountModel });
  await requestUpdateAccount(account);
  order(accountLocalQuery.updateAccount, accountsFb.updateAccount);
  expect(accountsFb.updateAccount).toHaveBeenCalledWith({ account: rawAccount });
  if (changed) {
    order(accountsFb.updateAccount, balanceLocalQuery.updateBalance);
    expect(balanceLocalQuery.updateBalance).toHaveBeenCalledWith({ accountId: account.id, openAmount: 100, closingAmount: 100 });
  } else {
    expect(balanceLocalQuery.updateBalance).not.toHaveBeenCalled();
  }
});

test('account status failure uses the existing finance_transaction fallback table', async () => {
  when(accountsFb.updateAccount).mockRejectedValue(failure);
  await changeAccountStatusById(account);
  order(accountLocalQuery.changeAccountStatusById, accountsFb.updateAccount, syncQueueLocalQuery.updateSyncQueueItem);
  expect(accountLocalQuery.changeAccountStatusById).toHaveBeenCalledWith(account.id);
  expect(accountsFb.updateAccount).toHaveBeenCalledWith({ account: { ...account, isActive: false } });
  expect(syncQueueLocalQuery.updateSyncQueueItem).toHaveBeenCalledWith({
    recordId: account.id, tableName: TRANSACTIONS, action: SyncQueueAction.UPDATE, payload: { ...account, isActive: false },
  });
});

test.each([TRANSACTION_TYPE.EXPENSE, TRANSACTION_TYPE.INCOME, TRANSACTION_TYPE.ADJUSTMENT])(
  'transaction type %s keeps its existing comma and sign handling',
  async (transactionType) => {
    const signed = transactionType === TRANSACTION_TYPE.INCOME ? 1250 : -1250;
    when(transactionLocalQuery.addNewTransaction).mockResolvedValue({ ...tx, amount: signed });
    await updateTransaction({ data: { ...transactionInput, transactionType } });
    order(transactionLocalQuery.addNewTransaction, transactionsFb.addNewTransaction, balanceLocalQuery.addNewBalance);
    expect(transactionLocalQuery.addNewTransaction).toHaveBeenCalledWith(expect.objectContaining({ amount: signed, transactionType }));
    expect(transactionsFb.addNewTransaction).toHaveBeenCalledWith({ transaction: rawTransaction });
    expect(balanceLocalQuery.addNewBalance).toHaveBeenCalledWith({ accountId: account.id, transactionId: 'tx', movementAmount: signed, dateRecord: at });
  },
);

test('amount, date, account and category edits recalculate from the old timestamp', async () => {
  const edited = { ...tx, accountId: 'new-a', recordAt: at };
  when(transactionLocalQuery.updateTransaction).mockResolvedValue({
    isUpdateBalance: true, prevTransaction: { accountId: 'old-a', toAccountId: '', recordAt: prior }, transactionUpdated: edited,
  });
  await updateTransaction({ data: { ...edited, amount: '1,250' } });
  order(transactionLocalQuery.updateTransaction, transactionsFb.updateTransaction, balanceLocalQuery.updateBalance, balanceLocalQuery.calculateBalanceAccountByDate);
  expect(transactionLocalQuery.updateTransaction).toHaveBeenCalledWith({
    id: 'tx', data: expect.objectContaining({ categoryId: 'new-category', accountId: 'new-a', amount: -1250, recordAt: at }),
  });
  expect(balanceLocalQuery.updateBalance).toHaveBeenCalledWith({
    transactionId: 'tx', accountId: 'old-a', newAccountId: 'new-a', movementAmount: -1250, dateRecord: at,
  });
  expect(balanceLocalQuery.calculateBalanceAccountByDate).toHaveBeenCalledWith({ accountId: 'old-a', date: prior });
});

test('creates both transfer movements serially and keeps the fee fields', async () => {
  const transfer = { ...tx, toAccountId: 'account-b', toAmount: 1250 };
  when(transactionLocalQuery.addNewTransaction).mockResolvedValue(transfer);
  await updateTransactionTransfer({ data: {
    ...transactionInput, transactionType: TRANSACTION_TYPE.TRANSFER, toAccountId: 'account-b', fee: 75, feeType: 'fixture-fee',
  } });
  expect(transactionLocalQuery.addNewTransaction).toHaveBeenCalledWith(expect.objectContaining({
    amount: -1250, toAmount: 1250, fee: 75, feeType: 'fixture-fee',
  }));
  order(transactionLocalQuery.addNewTransaction, transactionsFb.addNewTransaction, balanceLocalQuery.addNewBalance);
  expect(when(balanceLocalQuery.addNewBalance).mock.calls.map(([movement]) => [movement.accountId, movement.movementAmount]))
    .toEqual([[account.id, -1250], ['account-b', 1250]]);
});

test('transfer edit updates both new accounts before recalculating both old accounts', async () => {
  const transfer = { ...tx, accountId: 'new-a', toAccountId: 'new-b', toAmount: 1250 };
  when(transactionLocalQuery.updateTransaction).mockResolvedValue({
    isUpdateBalance: true, prevTransaction: { accountId: 'old-a', toAccountId: 'old-b', recordAt: prior }, transactionUpdated: transfer,
  });
  await updateTransactionTransfer({ data: { ...transfer, transactionType: TRANSACTION_TYPE.TRANSFER, fee: 75 } });
  order(transactionLocalQuery.updateTransaction, transactionsFb.updateTransaction, balanceLocalQuery.updateBalance, balanceLocalQuery.calculateBalanceAccountByDate);
  expect(when(balanceLocalQuery.updateBalance).mock.calls.map(([movement]) => [
    movement.accountId, movement.newAccountId, movement.movementAmount,
  ])).toEqual([['old-a', 'new-a', -1250], ['old-b', 'new-b', 1250]]);
  expect(when(balanceLocalQuery.calculateBalanceAccountByDate).mock.calls).toEqual([
    [{ accountId: 'old-a', date: prior }], [{ accountId: 'old-b', date: prior }],
  ]);
});

test.each(['', 'account-b'])('deleting a transaction queues the raw row and deletes applicable balances (%s)', async (destination) => {
  when(transactionLocalQuery.softDeleteTransactionById).mockResolvedValue({ ...tx, toAccountId: destination });
  when(transactionsFb.deleteTransactionById).mockRejectedValue(failure);
  await deleteTransactionById('tx');
  order(transactionLocalQuery.softDeleteTransactionById, transactionsFb.deleteTransactionById, syncQueueLocalQuery.updateSyncQueueItem, balanceLocalQuery.deleteBalance);
  expect(syncQueueLocalQuery.updateSyncQueueItem).toHaveBeenCalledWith({
    recordId: 'tx', tableName: TRANSACTIONS, action: SyncQueueAction.DELETE, payload: rawTransaction,
  });
  expect(when(balanceLocalQuery.deleteBalance).mock.calls)
    .toEqual((destination ? [account.id, destination] : [account.id]).map((accountId) => [{ accountId, transactionId: 'tx' }]));
});

test.each([true, false])('account deletion preserves affected account order and optional transaction cleanup (%s)', async (withTransactions) => {
  const transactionIds = withTransactions ? ['tx'] : [];
  when(transactionLocalQuery.clearTransactionsForAccount).mockResolvedValue({
    transactionIds,
    accountBalanceRecalculation: withTransactions ? [
      { accountId: account.id, recordAt: at }, { accountId: 'peer-b', recordAt: prior }, { accountId: 'peer-c', recordAt: at },
    ] : [],
  });
  when(accountsFb.deleteAccountById).mockRejectedValue(failure);
  when(transactionsFb.deleteTransactions).mockRejectedValue(failure);
  await requestDeleteAccount(account.id);
  order(accountLocalQuery.deleteAccountById, transactionLocalQuery.clearTransactionsForAccount, accountsFb.deleteAccountById);
  expect(when(balanceLocalQuery.calculateBalanceAccountByDate).mock.calls)
    .toEqual(withTransactions ? [[{ accountId: 'peer-b', date: prior }], [{ accountId: 'peer-c', date: at }]] : []);
  const accountFallback = { recordId: account.id, tableName: ACCOUNTS, action: SyncQueueAction.DELETE };
  const transactionFallback = { recordId: account.id, tableName: TRANSACTIONS, action: SyncQueueAction.DELETE, payload: { ids: ['tx'] } };
  expect(when(syncQueueLocalQuery.updateSyncQueueItem).mock.calls)
    .toEqual(withTransactions ? [[accountFallback], [transactionFallback]] : [[accountFallback]]);
  if (withTransactions) {
    order(balanceLocalQuery.calculateBalanceAccountByDate, accountsFb.deleteAccountById, syncQueueLocalQuery.updateSyncQueueItem, transactionsFb.deleteTransactions);
    expect(transactionsFb.deleteTransactions).toHaveBeenCalledWith(['tx']);
  } else {
    expect(transactionsFb.deleteTransactions).not.toHaveBeenCalled();
  }
});

test('a rejected account delete preserves the original error even if its log sink fails', async () => {
  const canary = 'SYNTHETIC_PRIVATE_ACCOUNT';
  const original = new Error(canary);
  when(accountLocalQuery.deleteAccountById).mockRejectedValueOnce(original);
  const info = jest.spyOn(console, 'info').mockImplementation(() => {
    throw new Error('synthetic console failure');
  });
  try {
    await expect(requestDeleteAccount(account.id)).rejects.toBe(original);
    expect(info.mock.calls).toEqual([
      ['error', 'account.delete.failed', { source: 'unknown', category: 'unknown' }],
    ]);
    expect(transactionLocalQuery.clearTransactionsForAccount).not.toHaveBeenCalled();
    expect(accountsFb.deleteAccountById).not.toHaveBeenCalled();
    expect(syncQueueLocalQuery.updateSyncQueueItem).not.toHaveBeenCalled();
  } finally {
    info.mockRestore();
  }
});

test('a rejected local create or queue write propagates, stopping later balance effects', async () => {
  when(transactionLocalQuery.addNewTransaction).mockRejectedValueOnce(failure);
  await expect(updateTransaction({ data: transactionInput })).rejects.toBe(failure);
  expect(transactionsFb.addNewTransaction).not.toHaveBeenCalled();
  when(transactionLocalQuery.addNewTransaction).mockResolvedValueOnce(tx);
  when(transactionsFb.addNewTransaction).mockRejectedValueOnce(failure);
  const queueError = new Error('queue rejection');
  when(syncQueueLocalQuery.updateSyncQueueItem).mockRejectedValueOnce(queueError);
  await expect(updateTransaction({ data: transactionInput })).rejects.toBe(queueError);
  expect(balanceLocalQuery.addNewBalance).not.toHaveBeenCalled();
});

test('UTC groups keep encounter order and retain equal-timestamp records', () => {
  const rows = [
    { ...tx, id: 'late', recordAt: '2024-01-20T23:30:00-02:00' as unknown as number },
    { ...tx, id: 'backdated', recordAt: prior },
    { ...tx, id: 'equal', recordAt: '2024-01-21T01:30:00Z' as unknown as number },
  ];
  expect(groupTransactionsByDay(rows).map((group) => [group.date, group.data.map((row) => row.id)]))
    .toEqual([['2024-01-21', ['late', 'equal']], ['2024-01-03', ['backdated']]]);
});

test('statement cutoff and rollover remain stable at a fixed clock', () => {
  jest.useFakeTimers().setSystemTime(new Date(2024, 2, 14, 12));
  try {
    const [period] = addStatementDates([{ month: new Date(2024, 1, 3, 12) }], 10);
    expect(period.startDate).toEqual(new Date(2024, 0, 10, 12));
    expect(period.endDate).toEqual(new Date(2024, 1, 10, 12));
    const periods = generateMonthlyStatements(
      [{ date: new Date(2024, 0, 9, 12).toISOString() }, { date: new Date(2024, 0, 11, 12).toISOString() }], 10,
    );
    expect(periods.map(({ startDate, endDate }) => [startDate?.getDate(), endDate?.getMonth(), endDate?.getDate()]))
      .toEqual([[11, 0, 10], [11, 1, 10]]);
  } finally {
    jest.useRealTimers();
  }
});

test('lend and borrow lookup retains the transaction-kind mapping', () => {
  expect(MAP_LEND_BORROW).toEqual({
    COLLECT_DEBTS: TRANSACTION_TYPE.INCOME,
    REPAYMENT: TRANSACTION_TYPE.EXPENSE,
  });
  expect([TRANSACTION_TYPE.EXPENSE, TRANSACTION_TYPE.INCOME, TRANSACTION_TYPE.TRANSFER, TRANSACTION_TYPE.ADJUSTMENT])
    .toEqual([0, 1, 2, 3]);
});

test('account grouping preserves header shape and optional sort order', () => {
  const later = { ...account, id: 'b', sortOrder: 20 };
  const earlier = { ...account, id: 'a', sortOrder: 10 };
  expect(groupAccountDataByKey([later, earlier], 'sortOrder')).toEqual([
    { id: 'header-1', title: expect.any(String), accountTypeId: 1 }, earlier, later,
  ]);
  expect(groupAccountDataByKey([later, earlier]).slice(1)).toEqual([later, earlier]);
});
