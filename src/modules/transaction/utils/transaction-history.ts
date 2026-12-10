import type { GroupedTransactionProps, StatementViewProps } from '../types';

export function addStatementDates(data: { month: Date | string }[], statementDay: number) {
  return data.map((item) => {
    const endDate = new Date(new Date(item.month).setDate(statementDay));
    const startDate = new Date(endDate);
    startDate.setMonth(endDate.getMonth() - 1);
    return { ...item, startDate, endDate };
  });
}

export function generateMonthlyStatements(
  referenceDates: { date: string }[],
  statementDay: number,
): StatementViewProps[] {
  const months: number[] = [];
  const latestStatementMonth = new Date();
  latestStatementMonth.setDate(statementDay);
  latestStatementMonth.setHours(23, 59, 59, 999);

  /** get all month available */
  referenceDates.forEach((item) => {
    // define statement of month
    const statementDayOfMonth = new Date(item.date);
    statementDayOfMonth.setDate(statementDay);
    statementDayOfMonth.setHours(23, 59, 59, 999);
    // if item date < statement of month , got this, else add month + 1 for next statement
    if (new Date(item.date).getTime() <= new Date(statementDayOfMonth).getTime()) {
      months.push(statementDayOfMonth.getTime());
    } else {
      statementDayOfMonth.setMonth(statementDayOfMonth.getMonth() + 1);
      months.push(statementDayOfMonth.getTime());
    }
  });

  /** all unique statement */
  const uniqueMonths = Array.from(
    new Set(
      months.filter(
        (item) => item <= latestStatementMonth.getTime() && item < new Date().getTime(),
      ),
    ),
  );

  return uniqueMonths.map((month) => {
    const startDate = new Date(month);
    startDate.setMonth(new Date(month).getMonth() - 1);
    startDate.setDate(new Date(startDate).getDate() + 1);
    return {
      startDate: new Date(startDate),
      month: new Date(month),
      endDate: new Date(month),
    };
  });
}

export function groupTransactionsByDay<T extends { recordAt: Date | number }>(
  data: T[],
): GroupedTransactionProps<T>[] {
  const groupedData: GroupedTransactionProps<T>[] = [];

  data.forEach((item) => {
    const date = new Date(item.recordAt);
    const day = date.toISOString().split('T')[0];

    // Find the index of the existing date in the result array
    const index = groupedData.findIndex((group) => group.date === day);

    // If the date is not found, add a new object with the date and an empty data array
    if (index === -1) {
      groupedData.push({ date: day, data: [] });
    }

    // Push the item to the corresponding data array
    groupedData.find((group) => group.date === day)?.data.push(item);
  });

  return groupedData;
}
