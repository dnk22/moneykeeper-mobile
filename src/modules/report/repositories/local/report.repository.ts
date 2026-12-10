import * as reportQueries from './report.query';

export type { TQueryGetExpenseIncomeReportGroupByDate } from './report.query';

async function readReport<T>(read: () => Promise<T>, errorMessage: string): Promise<T> {
  try {
    return await read();
  } catch {
    // This façade historically gives its callers a safe method-specific message.
    throw new Error(errorMessage);
  }
}

// Keep both existing Report entry points, with one source for their SQL and result shapes.
export class ReportLocalQuery {
  private static instance: ReportLocalQuery;

  private constructor() {}

  public static getInstance(): ReportLocalQuery {
    if (!ReportLocalQuery.instance) {
      ReportLocalQuery.instance = new ReportLocalQuery();
    }
    return ReportLocalQuery.instance;
  }

  public queryGetAllBalance() {
    return readReport(reportQueries.queryGetAllBalance, 'Failed to get all balance data');
  }

  public queryGetSummaryAccountById(
    input: Parameters<typeof reportQueries.queryGetSummaryAccountById>[0],
  ) {
    return readReport(
      () => reportQueries.queryGetSummaryAccountById(input),
      'Failed to get account summary',
    );
  }

  public queryGetCurrentBalanceCreditCardByAccountId(
    input: Parameters<typeof reportQueries.queryGetCurrentBalanceCreditCardByAccountId>[0],
  ) {
    return readReport(
      () => reportQueries.queryGetCurrentBalanceCreditCardByAccountId(input),
      'Failed to get current credit card balance',
    );
  }

  public queryGetPaymentDueCreditCardByAccountId(
    input: Parameters<typeof reportQueries.queryGetPaymentDueCreditCardByAccountId>[0],
  ) {
    return readReport(
      () => reportQueries.queryGetPaymentDueCreditCardByAccountId(input),
      'Failed to get credit card payment due',
    );
  }

  public getCurrentBalanceAllAccount() {
    return readReport(
      reportQueries.getCurrentBalanceAllAccount,
      'Failed to get current balance for all accounts',
    );
  }

  public getExpenseIncomeInRangeDate(rangeDate: string) {
    return readReport(
      () => reportQueries.getExpenseIncomeInRangeDate(rangeDate),
      'Failed to get expense income in date range',
    );
  }

  public queryAccountStatement({ isDebt }: { isDebt: boolean }) {
    return readReport(
      () => reportQueries.queryAccountStatement(isDebt),
      'Failed to get account statement',
    );
  }

  public queryGetDebtLoanList(input: Parameters<typeof reportQueries.queryGetDebtLoanList>[0]) {
    return readReport(
      () => reportQueries.queryGetDebtLoanList(input),
      'Failed to get debt/loan list',
    );
  }

  public queryGetDebtLoanStatementSummary(
    input: Parameters<typeof reportQueries.queryGetDebtLoanStatementSummary>[0],
  ) {
    return readReport(
      () => reportQueries.queryGetDebtLoanStatementSummary(input),
      'Failed to get debt/loan statement summary',
    );
  }

  public queryGetDebtLoanDetailByPerson(
    input: Parameters<typeof reportQueries.queryGetDebtLoanDetailByPerson>[0],
  ) {
    return readReport(
      () => reportQueries.queryGetDebtLoanDetailByPerson(input),
      'Failed to get debt/loan detail by person',
    );
  }

  public queryGetExpenseIncomeReportByCurrentDate(
    input: Parameters<typeof reportQueries.queryGetExpenseIncomeReportByCurrentDate>[0],
  ) {
    return readReport(
      () => reportQueries.queryGetExpenseIncomeReportByCurrentDate(input),
      'Failed to get expense income report by current date',
    );
  }

  public queryGetExpenseIncomeReportGroupByDate(
    input: Parameters<typeof reportQueries.queryGetExpenseIncomeReportGroupByDate>[0],
  ) {
    return readReport(
      () => reportQueries.queryGetExpenseIncomeReportGroupByDate(input),
      'Failed to get expense income report group by date',
    );
  }
}

export const reportLocalQuery = ReportLocalQuery.getInstance();
