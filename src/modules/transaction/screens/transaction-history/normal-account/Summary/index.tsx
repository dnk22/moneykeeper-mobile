import { useTransactionStore } from '../../../../store/transaction.store';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useCustomTheme } from 'resources/theme';
import { useFocusEffect } from '@react-navigation/native';
import { queryGetSummaryAccountById } from 'modules/report/repositories/local';
import { formatNumber } from 'core/utils/math';
import SvgIcon from 'ui/components/SvgIcon';
import RNText from 'ui/components/Text';
import styles from './styles';

function Summary({ accountId }: { accountId: string }) {
  const { colors } = useCustomTheme();
  const refreshTransactionHistory = useTransactionStore((state) => state.refreshVersion);
  const [summary, setSummary] = useState<Record<string, number>>({
    totalIncome: 0,
    totalExpense: 0,
  });

  useFocusEffect(
    useCallback(() => {
      queryGetSummaryAccountById({ accountId }).then((res) => {
        setSummary({
          totalIncome: res ? res.totalIncome ?? 0 : 0,
          totalExpense: res ? res.totalExpense ?? 0 : 0,
        });
      });
    }, [accountId, refreshTransactionHistory]),
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      <View style={styles.item}>
        <View style={styles.title}>
          <SvgIcon name="arrowCircleUp" color="green" size={14} />
          <RNText fontSize={14}>Tổng Thu</RNText>
        </View>
        <View>
          <RNText fontSize={16} color="green">
            {formatNumber(summary.totalIncome, true)}
          </RNText>
        </View>
      </View>
      <View style={styles.divider} />
      <View style={styles.item}>
        <View style={styles.title}>
          <SvgIcon name="arrowCircleDown" color="red" size={14} />
          <RNText fontSize={14}>Tổng Chi</RNText>
        </View>
        <View>
          <RNText fontSize={16} color="red">
            {formatNumber(summary.totalExpense, true)}
          </RNText>
        </View>
      </View>
    </View>
  );
}
export default Summary;
