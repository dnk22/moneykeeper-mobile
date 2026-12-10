import { sql } from 'drizzle-orm';
import {
  endOfMonth,
  endOfQuarter,
  endOfYear,
  startOfMonth,
  startOfQuarter,
  startOfYear,
} from 'date-fns';
import { withDatabase } from 'core/database/client/database.client';
import { ACCOUNT_CATEGORY_ID } from 'modules/account/constants';
import { TRANSACTION_LEND_BORROW_NAME } from 'modules/category/constants';
import type { TRANSACTION_CATEGORY_TYPE } from 'modules/category/constants';
import { TRANSACTION_TYPE } from 'modules/transaction/constants';
import { VIEW_EXPENSE_INCOME_REPORT_BY } from '../../constants/report.constants';
import type { DebtLoanTypes } from '../../types/debt-loan.types';
import type { TGetDebtLoanDetailByPerson } from '../../types/debt-loan-detail.types';

const { BORROW, COLLECT_DEBTS, LEND, REPAYMENT } = TRANSACTION_LEND_BORROW_NAME;
const debtLoanCategory = sql`(${BORROW}, ${COLLECT_DEBTS}, ${LEND}, ${REPAYMENT})`;
const debtLoanNames = (isDebt: boolean) =>
  isDebt ? ([LEND, COLLECT_DEBTS] as const) : ([BORROW, REPAYMENT] as const);

type IncomeExpense = {
  totalIncome: number | null;
  totalExpense: number | null;
};

type DashboardTotals = {
  income: number | null;
  expense: number | null;
};

type DashboardCategory = {
  categoryParentId: string;
  categoryName: string;
  expense: number;
};

type AccountStatementRow = {
  id: string;
  accountName: string;
  logo: string;
  isActive: 0 | 1;
  accountTypeId: ACCOUNT_CATEGORY_ID;
  sortOrder: number | null;
  value: number | null;
};

type BalanceReportRow = {
  id: string;
  _status: string;
  _changed: string;
  remoteId: string | null;
  _id: number;
  transactionId: string | null;
  accountId: string | null;
  openAmount: number;
  movementAmount: number;
  closingAmount: number;
  dateRecord: number | null;
};

type DebtLoanSummary = {
  total: number | null;
  collected: number | null;
};

type ReportDates = {
  isIncludesDetLoan?: boolean;
  startDate: Date;
  endDate: Date;
};

const utcDateBounds = (startDate: number | Date, endDate: number | Date) => {
  const startOfDay = new Date(startDate).setUTCHours(0, 0, 0, 0);
  const endOfDay = new Date(endDate).setUTCHours(23, 59, 59, 999);
  if (!Number.isFinite(startOfDay) || !Number.isFinite(endOfDay)) {
    // Legacy SQL rejected an invalid date; binding NaN must not turn it into an empty range.
    throw new Error('Invalid report date range');
  }
  return { startOfDay, endOfDay };
};

const latestBalancePerAccount = sql`
  LEFT JOIN (
    SELECT
      b._id,
      b.accountId,
      b.closingAmount,
      b.dateRecord,
      ROW_NUMBER() OVER (PARTITION BY b.accountId ORDER BY b.dateRecord DESC, b._id DESC) AS row_num
    FROM balance b
  ) bal ON bal.accountId = acc.id AND bal.row_num = 1
`;

export const queryGetAllBalance = () =>
  withDatabase((db) => db.all<BalanceReportRow>(sql`SELECT * FROM balance`));

export const queryGetSummaryAccountById = ({ accountId }: { accountId: string }) =>
  withDatabase(async (db) => {
    const result = await db.all<IncomeExpense>(sql`
      SELECT
        SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END)
          + SUM(CASE WHEN amount < 0 AND toAccountId = ${accountId} THEN toAmount ELSE 0 END)
          AS totalIncome,
        SUM(CASE WHEN amount < 0 AND accountId = ${accountId} THEN amount ELSE 0 END)
          AS totalExpense
      FROM finance_transaction
      WHERE (accountId = ${accountId} OR toAccountId = ${accountId})
        AND _status != 'deleted'
        AND excludeReport = 0
    `);
    return result[0] ?? 0;
  });

export const queryGetCurrentBalanceCreditCardByAccountId = ({ accountId }: { accountId: string }) =>
  withDatabase(async (db) => {
    const result = await db.all<{ closingAmount: number | null }>(sql`
      SELECT closingAmount, MAX(dateRecord) FROM balance
      WHERE accountId = ${accountId}
    `);
    return result.length ? result[0].closingAmount : 0;
  });

export const queryGetPaymentDueCreditCardByAccountId = async ({
  accountId,
  startDate,
  endDate,
}: {
  accountId: string;
  startDate: number | Date;
  endDate: number | Date;
}) => {
  if (!startDate || !endDate) return 0;

  const { startOfDay, endOfDay } = utcDateBounds(startDate, endDate);
  return withDatabase(async (db) => {
    const result = await db.all<Pick<IncomeExpense, 'totalExpense'>>(sql`
      SELECT SUM(CASE WHEN amount < 0 AND accountId = ${accountId} THEN amount ELSE 0 END)
        AS totalExpense
      FROM finance_transaction
      WHERE (accountId = ${accountId} OR toAccountId = ${accountId})
        AND recordAt BETWEEN ${startOfDay} AND ${endOfDay}
        AND _status != 'deleted'
        AND excludeReport = 0
    `);
    return result.length ? result[0].totalExpense : 0;
  });
};

export const getCurrentBalanceAllAccount = () =>
  withDatabase(async (db) => {
    const [totalMoneyInAccount] = await db.all<{ value: number | null }>(sql`
      SELECT acc.id, SUM(bal.closingAmount) AS value FROM account acc
      ${latestBalancePerAccount}
      WHERE acc._status != 'deleted'
    `);
    const [debtLoan] = await db.all<{ debt: number | null; loan: number | null }>(sql`
      SELECT
        SUM(CASE WHEN transC.categoryName = ${LEND} THEN amount ELSE 0 END)
          + SUM(CASE WHEN transC.categoryName = ${COLLECT_DEBTS} THEN amount ELSE 0 END) AS debt,
        SUM(CASE WHEN transC.categoryName = ${BORROW} THEN amount ELSE 0 END)
          + SUM(CASE WHEN transC.categoryName = ${REPAYMENT} THEN amount ELSE 0 END) AS loan
      FROM finance_transaction trans
      LEFT JOIN transaction_category transC ON transC.id = trans.categoryId
      WHERE trans._status != 'deleted' AND transC.categoryName IN ${debtLoanCategory}
    `);
    const netDebtLoan = Math.abs(debtLoan?.debt ?? 0) - (debtLoan?.loan ?? 0);
    return (totalMoneyInAccount?.value ?? 0) + netDebtLoan;
  });

const dashboardDateBounds = (rangeDate: string) => {
  const start = new Date();
  const end = new Date();
  switch (rangeDate) {
    case 'now': {
      const { startOfDay, endOfDay } = utcDateBounds(start, end);
      return [startOfDay, endOfDay] as const;
    }
    case 'quart':
      return [startOfQuarter(start).getTime(), endOfQuarter(end).getTime()] as const;
    case 'year':
      return [startOfYear(start).getTime(), endOfYear(end).getTime()] as const;
    default:
      return [startOfMonth(start).getTime(), endOfMonth(end).getTime()] as const;
  }
};

export const getExpenseIncomeInRangeDate = (rangeDate: string) => {
  const [startDate, endDate] = dashboardDateBounds(rangeDate);
  return withDatabase(async (db) => {
    // Dashboard retains the Phase 3.8-C1 flag semantics; other report predicates remain unchanged.
    const totalAmount = await db.all<DashboardTotals>(sql`
      SELECT SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END) AS income,
        SUM(CASE WHEN amount < 0 THEN -amount ELSE 0 END) AS expense
      FROM finance_transaction
      WHERE _status != 'deleted' AND (excludeReport IS NULL OR excludeReport = 0)
        AND transactionType != ${TRANSACTION_TYPE.TRANSFER}
        AND recordAt BETWEEN ${startDate} AND ${endDate}
    `);
    const categoryGroup = await db.all<DashboardCategory>(sql`
      SELECT
        COALESCE(tc.parentId, t.categoryId) AS categoryParentId,
        COALESCE(tc_parent.categoryName, 'Uncategorized') AS categoryName,
        SUM(CASE WHEN t.amount < 0 THEN -t.amount ELSE 0 END) AS expense
      FROM finance_transaction t
      JOIN transaction_category tc ON t.categoryId = tc.id
      LEFT JOIN transaction_category tc_parent ON COALESCE(tc.parentId, t.categoryId) = tc_parent.id
      WHERE t._status != 'deleted'
        AND t.transactionType != ${TRANSACTION_TYPE.TRANSFER}
        AND t.transactionType != ${TRANSACTION_TYPE.INCOME}
        AND (t.excludeReport IS NULL OR t.excludeReport = 0)
        AND t.recordAt BETWEEN ${startDate} AND ${endDate}
      GROUP BY COALESCE(tc.parentId, t.categoryId)
      ORDER BY expense DESC
    `);
    return { totalAmount, categoryGroup };
  });
};

export const queryAccountStatement = (isOwnedViewType: boolean) => {
  const accountTypeFilter = isOwnedViewType
    ? sql`acc.accountTypeId != ${ACCOUNT_CATEGORY_ID.CREDITCARD}`
    : sql`acc.accountTypeId = ${ACCOUNT_CATEGORY_ID.CREDITCARD}`;
  return withDatabase((db) =>
    db.all<AccountStatementRow>(sql`
      SELECT acc.id, acc.accountName, acc.accountLogo AS logo, acc.isActive,
        acc.accountTypeId, acc.sortOrder, bal.closingAmount AS value
      FROM account acc
      ${latestBalancePerAccount}
      WHERE acc._status != 'deleted' AND ${accountTypeFilter}
    `),
  );
};

export const queryGetDebtLoanList = ({ isDebt }: { isDebt: boolean }) => {
  const [principal, settlement] = debtLoanNames(isDebt);
  return withDatabase((db) =>
    db.all<DebtLoanTypes>(sql`
      SELECT trans.id, trans.categoryId, trans.relatedPerson, transC.categoryType,
        SUM(trans.amount) AS value, transC.categoryName
      FROM finance_transaction trans
      LEFT JOIN transaction_category transC ON transC.id = trans.categoryId
      WHERE trans._status != 'deleted' AND transC.categoryName IN (${principal}, ${settlement})
      GROUP BY trans.relatedPerson
    `),
  );
};

export const queryGetDebtLoanStatementSummary = ({ isDebt }: { isDebt: boolean }) => {
  const [principal, settlement] = debtLoanNames(isDebt);
  return withDatabase((db) =>
    db.all<DebtLoanSummary>(sql`
      SELECT SUM(CASE WHEN transC.categoryName = ${principal} THEN amount ELSE 0 END) AS total,
        SUM(CASE WHEN transC.categoryName = ${settlement} THEN amount ELSE 0 END) AS collected
      FROM finance_transaction trans
      LEFT JOIN transaction_category transC ON transC.id = trans.categoryId
      WHERE trans._status != 'deleted' AND transC.categoryName IN (${principal}, ${settlement})
    `),
  );
};

export const queryGetDebtLoanDetailByPerson = ({
  relatedPerson,
  type,
}: {
  relatedPerson: string;
  type: TRANSACTION_CATEGORY_TYPE;
}) => {
  const [principal, settlement] = debtLoanNames(!type);
  return withDatabase((db) =>
    db.all<TGetDebtLoanDetailByPerson>(sql`
      SELECT trans.id, bal._id, transC.categoryType, transC.categoryName, transC.icon,
        trans.descriptions, trans.amount, trans.recordAt, acc.accountLogo, acc.accountName
      FROM finance_transaction trans
      LEFT JOIN transaction_category transC ON transC.id = trans.categoryId
      LEFT JOIN account acc ON acc.id = trans.accountId
      LEFT JOIN balance bal ON bal.transactionId = trans.id
      WHERE trans._status != 'deleted' AND trans.relatedPerson = ${relatedPerson}
        AND transC.categoryName IN (${principal}, ${settlement})
    `),
  );
};

const reportTotals = sql`
  SUM(CASE WHEN amount >= 0 THEN amount ELSE 0 END) AS totalIncome,
  SUM(CASE WHEN amount < 0 THEN amount ELSE 0 END) AS totalExpense
`;

const reportDateFilter = ({ startDate, endDate, isIncludesDetLoan }: ReportDates) => {
  const { startOfDay, endOfDay } = utcDateBounds(startDate, endDate);
  const excludeDebt = isIncludesDetLoan
    ? sql.empty()
    : sql`AND transC.categoryName NOT IN ${debtLoanCategory}`;
  return sql`
    WHERE trans._status != 'deleted' ${excludeDebt} AND trans.excludeReport = 0
      AND trans.recordAt BETWEEN ${startOfDay} AND ${endOfDay}
  `;
};

export const queryGetExpenseIncomeReportByCurrentDate = (dates: ReportDates) =>
  withDatabase((db) =>
    db.all<IncomeExpense>(sql`
      SELECT ${reportTotals}
      FROM finance_transaction trans
      LEFT JOIN transaction_category transC ON transC.id = trans.categoryId
      ${reportDateFilter(dates)}
    `),
  );

export type TQueryGetExpenseIncomeReportGroupByDate = IncomeExpense & {
  date: string | null;
};

const sqlYear = sql`strftime('%Y', datetime(recordAt/1000, 'unixepoch'))`;
const sqlMonthNumber = sql`strftime('%m', datetime(recordAt/1000, 'unixepoch'))`;
const sqlMonth = sql`strftime('%Y-%m', datetime(recordAt/1000, 'unixepoch'))`;
const sqlQuarterStart = sql`
  ${sqlYear} || '-' ||
  CASE
    WHEN ${sqlMonthNumber} BETWEEN '01' AND '03' THEN '1'
    WHEN ${sqlMonthNumber} BETWEEN '04' AND '06' THEN '4'
    WHEN ${sqlMonthNumber} BETWEEN '07' AND '09' THEN '7'
    ELSE '10'
  END
`;

const groupedDateSql = (type: VIEW_EXPENSE_INCOME_REPORT_BY) => {
  switch (type) {
    case VIEW_EXPENSE_INCOME_REPORT_BY.MONTH:
      return { selectDate: sqlMonth, order: sql`GROUP BY ${sqlMonth} ORDER BY ${sqlMonth} DESC` };
    case VIEW_EXPENSE_INCOME_REPORT_BY.QUARTER:
      return { selectDate: sqlQuarterStart, order: sql`GROUP BY date ORDER BY date DESC` };
    case VIEW_EXPENSE_INCOME_REPORT_BY.YEAR:
      // The existing year view groups by year but returns the sampled month.
      return { selectDate: sqlMonth, order: sql`GROUP BY ${sqlYear} ORDER BY ${sqlYear} DESC` };
    default:
      return { selectDate: sqlMonth, order: sql.empty() };
  }
};

export const queryGetExpenseIncomeReportGroupByDate = ({
  type,
  ...dates
}: ReportDates & { type: VIEW_EXPENSE_INCOME_REPORT_BY }) => {
  const { selectDate, order } = groupedDateSql(type);
  return withDatabase((db) =>
    db.all<TQueryGetExpenseIncomeReportGroupByDate>(sql`
      SELECT ${reportTotals}, ${selectDate} AS date
      FROM finance_transaction trans
      LEFT JOIN transaction_category transC ON transC.id = trans.categoryId
      ${reportDateFilter(dates)}
      ${order}
    `),
  );
};
