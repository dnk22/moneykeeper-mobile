import { memo } from 'react';
import { View } from 'react-native';
import isEqual from 'react-fast-compare';
import { useCustomTheme } from 'resources/theme';
import RNText from 'ui/components/Text';

import { formatNumber } from 'core/utils/math';
import { formatDateLocal } from 'core/utils/date';
import { VIEW_EXPENSE_INCOME_REPORT_BY } from '../../../../constants/report.constants';
import type { TQueryGetExpenseIncomeReportGroupByDate } from '../../../../repositories/local/report.query';
import styles from '../../styles';

function Item({
  data,
  type,
}: {
  data: TQueryGetExpenseIncomeReportGroupByDate;
  type: VIEW_EXPENSE_INCOME_REPORT_BY;
}) {
  const { colors } = useCustomTheme();

  const formatDateByType =
    type === VIEW_EXPENSE_INCOME_REPORT_BY.MONTH
      ? 'MMMM'
      : type === VIEW_EXPENSE_INCOME_REPORT_BY.QUARTER
      ? 'qqqq'
      : 'yyyy';

  return (
    <View style={[styles.group, { backgroundColor: colors.surface }]}>
      <RNText preset="widgetTitle" color={colors.primary} style={styles.dateTitle}>
        {data.date ? formatDateLocal(new Date(data.date), formatDateByType) : ''}
      </RNText>
      <View style={styles.itemDetail}>
        <View style={styles.col}>
          <RNText style={styles.itemTitle} fontSize={14}>
            Thu
          </RNText>
          <RNText color={colors.success}>
            {formatNumber(data.totalIncome ?? undefined, true)}
          </RNText>
        </View>
        <View style={styles.col}>
          <RNText style={styles.itemTitle} fontSize={14}>
            Chi
          </RNText>
          <RNText color={colors.error}>{formatNumber(data.totalExpense ?? undefined, true)}</RNText>
        </View>
        <View style={styles.col}>
          <RNText style={styles.itemTitle} fontSize={14}>
            Dư
          </RNText>
          <RNText>
            {formatNumber((data.totalIncome ?? 0) - (data.totalExpense ?? 0) || 0, true)}
          </RNText>
        </View>
      </View>
    </View>
  );
}

export default memo(Item, isEqual);
