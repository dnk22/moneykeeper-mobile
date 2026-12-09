import { ACCOUNT_CATEGORY_ID, getAccountTypeById } from 'modules/account/constants';
import { VIEW_EXPENSE_INCOME_REPORT_BY } from '../constants';
import { convertDebtLoanData, convertFinancialData } from '../screens/financial-statement/utils/financial-statement';
import { getTotalAmount } from '../utils/report-totals';

describe('report characterization', () => {
  it('preserves grouped account order, signed owned totals and original rows', () => {
    const rows = [
      { accountTypeId: ACCOUNT_CATEGORY_ID.MONEY, value: 100 },
      { accountTypeId: ACCOUNT_CATEGORY_ID.BANK, value: 40 },
      { accountTypeId: ACCOUNT_CATEGORY_ID.MONEY, value: -30 },
    ];
    const cash = getAccountTypeById(ACCOUNT_CATEGORY_ID.MONEY);
    const bank = getAccountTypeById(ACCOUNT_CATEGORY_ID.BANK);
    expect(convertFinancialData(rows, true)).toEqual([
      { accountName: cash.name, logo: cash.icon, value: 70, data: [rows[0], rows[2]] },
      { accountName: bank.name, logo: bank.icon, value: 40, data: [rows[1]] },
    ]);
    expect(convertFinancialData(rows, false).map((row) => row.value)).toEqual([130, 40]);
  });

  it('keeps debt grouping, absolute amounts, zero filtering and view icons', () => {
    const rows = [
      { categoryName: 'Fixture category', value: -25 },
      { categoryName: 'Fixture category', value: 10 },
      { categoryName: 'Zero', value: 0 },
    ];
    expect(convertDebtLoanData(rows, true)).toEqual([{
      accountName: 'Fixture category', logo: 'lend', value: 35,
      data: [{ ...rows[0], value: 25 }, rows[1]],
    }]);
    expect(convertDebtLoanData(rows, false)[0].logo).toBe('borrowed');
    expect(rows[0].value).toBe(-25);
  });

  it('preserves empty and signed total behavior', () => {
    expect(convertFinancialData([], true)).toEqual([]);
    expect(convertDebtLoanData([], false)).toEqual([]);
    expect(getTotalAmount([])).toBe(0);
    expect(getTotalAmount([{ value: 100 }, { value: -30 }])).toBe(70);
  });

  it('preserves the existing report period enum values', () => {
    expect([
      VIEW_EXPENSE_INCOME_REPORT_BY.MONTH,
      VIEW_EXPENSE_INCOME_REPORT_BY.QUARTER,
      VIEW_EXPENSE_INCOME_REPORT_BY.YEAR,
      VIEW_EXPENSE_INCOME_REPORT_BY.FREE,
    ]).toEqual([0, 1, 2, 3]);
  });
});
