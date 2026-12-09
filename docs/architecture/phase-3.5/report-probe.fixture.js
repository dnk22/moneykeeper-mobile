// Copy to a temporary root entry only in an isolated QA checkout.
// Run against the dedicated Phase 3.4 synthetic database, never user data.
import React, { useEffect, useState } from 'react';
import { AppRegistry, ScrollView, Text } from 'react-native';
import { accountLocalQuery } from './src/modules/account/repositories/local';
import { TRANSACTION_CATEGORY_TYPE } from './src/modules/category/constants';
import { VIEW_EXPENSE_INCOME_REPORT_BY } from './src/modules/report/constants';
import * as functional from './src/modules/report/repositories/local/report.query';
import { reportLocalQuery as repository } from './src/modules/report/repositories/local/report.repository';

async function capture(run) {
  try {
    return { ok: true, result: await run() };
  } catch (error) {
    return { ok: false, code: error?.code ?? null, message: String(error?.message ?? error) };
  }
}

async function exercise() {
  const accounts = await accountLocalQuery.getAccounts();
  const first = accounts.find((row) => row.accountName === 'phase34-disposable-fixture');
  const peer = accounts.find((row) => row.accountName === 'Fixture Peer');
  if (accounts.length !== 2 || !first || !peer) {
    throw new Error('Use the isolated Phase 3.4 fixture only');
  }
  const range = { startDate: new Date('2024-01-01T00:00:00Z'), endDate: new Date('2024-12-31T23:59:59Z') };
  const cases = [
    ['allBalance', (q) => q.queryGetAllBalance()],
    ['currentBalanceAll', (q) => q.getCurrentBalanceAllAccount()],
    ['accountSummary', (q) => q.queryGetSummaryAccountById({ accountId: first.id })],
    ['cardBalance', (q) => q.queryGetCurrentBalanceCreditCardByAccountId({ accountId: peer.id })],
    ['cardDue', (q) => q.queryGetPaymentDueCreditCardByAccountId({ accountId: peer.id, ...range })],
    ['expenseIncomeFixed', (q) => q.queryGetExpenseIncomeReportByCurrentDate({ ...range, isIncludesDetLoan: false })],
    ['expenseIncomeIncludingDebt', (q) => q.queryGetExpenseIncomeReportByCurrentDate({ ...range, isIncludesDetLoan: true })],
    ...Object.entries(VIEW_EXPENSE_INCOME_REPORT_BY)
      .filter(([, type]) => typeof type === 'number')
      .map(([name, type]) => ['period-' + name, (q) => q.queryGetExpenseIncomeReportGroupByDate({ ...range, type })]),
    ['loanList', (q) => q.queryGetDebtLoanList({ isDebt: true })],
    ['debtList', (q) => q.queryGetDebtLoanList({ isDebt: false })],
    ['loanSummary', (q) => q.queryGetDebtLoanStatementSummary({ isDebt: true })],
    ['debtSummary', (q) => q.queryGetDebtLoanStatementSummary({ isDebt: false })],
    ['debtDetail', (q) => q.queryGetDebtLoanDetailByPerson({ relatedPerson: 'Fixture Peer', type: TRANSACTION_CATEGORY_TYPE.EXPENSE })],
    ...['now', 'month', 'quart', 'year'].map((period) => ['dashboard-' + period, (q) => q.getExpenseIncomeInRangeDate(period)]),
  ];
  const results = { functional: {}, repository: {} };
  // Compare each implementation against its own baseline, not against the other.
  for (const [name, run] of cases) {
    results.functional[name] = await capture(() => run(functional));
    results.repository[name] = await capture(() => run(repository));
  }
  for (const flag of [true, false]) {
    results.functional['accountStatement-' + flag] = await capture(() => functional.queryAccountStatement(flag));
    results.repository['accountStatement-' + flag] = await capture(() => repository.queryAccountStatement({ isDebt: flag }));
  }
  return results;
}

function Probe() {
  const [output, setOutput] = useState('Running isolated report queries');
  useEffect(() => {
    exercise().then((result) => {
      const json = JSON.stringify(result);
      console.log('PHASE35_REPORT_SNAPSHOT ' + json);
      setOutput(json);
    }).catch((error) => setOutput('FAIL: ' + String(error?.message ?? error)));
  }, []);
  return <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 80 }}><Text>{output}</Text></ScrollView>;
}
AppRegistry.registerComponent('moneykeeper', () => Probe);
