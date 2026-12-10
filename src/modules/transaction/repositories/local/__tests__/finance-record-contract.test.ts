import { convertDataToFb } from 'core/firebase/shared/firebase.payload';
import {
  createAccountValues,
  updateAccountValues,
  type AccountRow,
} from 'modules/account/repositories/local/account.record';
import {
  createTransactionValues,
  updateTransactionValues,
  type TransactionRow,
} from '../transaction.record';

const account: AccountRow = {
  id: 'fixture-account',
  _status: 'created',
  _changed: '',
  remoteId: null,
  accountName: 'Wallet',
  accountLogo: 'wallet',
  initialAmount: 100.125,
  accountTypeId: 1,
  bankId: null,
  currency: 'vnd',
  descriptions: 'kept',
  isActive: true,
  excludeReport: null,
  sortOrder: 1,
  termType: null,
  termMonth: null,
  interestRate: null,
  interestPaymentType: null,
  dueType: null,
  startDate: null,
  endDate: null,
  interestPaymentToAccount: null,
  savingFromAccountId: null,
  numberDayOfYear: null,
  isCCReminder: false,
  creditCardReminderList: '',
  creditCardStatementDay: 1,
  creditCardDayAfterStatement: 0,
  created_at: 100,
  updated_at: 120,
};

const transaction: TransactionRow = {
  id: 'fixture-transaction',
  _status: 'synced',
  _changed: '',
  remoteId: null,
  amount: -12.75,
  toAmount: 12.75,
  transactionType: 3,
  categoryId: '',
  descriptions: 'unchanged',
  recordAt: 86_400_001,
  accountId: 'from',
  location: null,
  eventName: null,
  fee: 0.125,
  feeType: '',
  excludeReport: true,
  attachment: null,
  giver: null,
  payee: null,
  closingAmount: 0,
  relatedPerson: null,
  toAccountId: 'to',
  created_at: 100,
  updated_at: 120,
};

test('keeps explicitly seeded IDs, account precision and sanitized field values', () => {
  expect(
    createAccountValues(
      "remote-'id",
      {
        accountName: '  Wallet  ',
        descriptions: '  first  ',
        initialAmount: 100.125,
        excludeReport: 0,
        isActive: 1,
        startDate: new Date(946_684_800_005),
        userId: 'not-persisted',
      },
      240,
    ),
  ).toEqual({
    id: "remote-'id",
    accountName: 'Wallet',
    descriptions: 'first',
    initialAmount: 100.125,
    excludeReport: false,
    isActive: true,
    startDate: 946_684_800_005,
    created_at: 240,
    updated_at: 240,
  });
});

test('preserves omitted fields and queued metadata while Firebase receives the same wire values', () => {
  const values = updateAccountValues(
    account,
    {
      descriptions: undefined,
      accountName: '  Revised  ',
      initialAmount: 100.125,
    },
    500,
  );
  const payload = { ...account, ...values };
  expect(payload).toMatchObject({
    _status: 'created',
    _changed: 'updated_at,descriptions,accountName',
    accountName: 'Revised',
    descriptions: null,
    currency: 'vnd',
    created_at: 100,
    updated_at: 500,
  });
  expect(JSON.parse(JSON.stringify(payload))).toHaveProperty('_status', 'created');
  expect(JSON.parse(JSON.stringify(convertDataToFb(payload)))).toEqual(
    expect.objectContaining({ descriptions: null, currency: 'vnd', initialAmount: 100.125 }),
  );
  expect(convertDataToFb(payload)).toMatchObject({ _status: undefined, _changed: undefined });
});

test.each([
  [undefined, null],
  [0, false],
  [1, true],
  [true, true],
] as const)(
  'exclusion %p retains independent nullable/false/true payload values',
  (value, expected) => {
    const values = updateTransactionValues(transaction, { excludeReport: value }, 120);
    expect(values.excludeReport).toBe(expected);
    expect(values._status).toBe(expected === true ? 'synced' : 'updated');
    expect(values._changed).toBe(expected === true ? '' : 'excludeReport');
  },
);

test('keeps transfer signs, decimal fees, UTC timestamp and compatibility defaults', () => {
  const values = createTransactionValues(
    'candidate-tx',
    {
      accountId: 'from',
      toAccountId: 'to',
      amount: -12.75,
      toAmount: 12.75,
      fee: 0.125,
      feeType: 'sender',
      recordAt: new Date(86_400_001),
      eventName: '  transfer  ',
      attachment: null,
    },
    200,
  );
  expect(values).toEqual({
    id: 'candidate-tx',
    accountId: 'from',
    toAccountId: 'to',
    amount: -12.75,
    toAmount: 12.75,
    fee: 0.125,
    feeType: 'sender',
    recordAt: 86_400_001,
    eventName: 'transfer',
    attachment: null,
    created_at: 200,
    updated_at: 200,
  });
});
