import React, { memo, useContext } from 'react';
import { View } from 'react-native';
import isEqual from 'react-fast-compare';
import RNText from 'ui/components/Text';
import { formatNumber } from 'core/utils/math';
import { TransactionHistoryContext } from '../context';
import CurrentBalance from './CurrentBalance';
import PaymentDue from './PaymentDue';
import styles from './styles';

function Summary() {
  const { colors, currentStatement, initialAmount } = useContext(TransactionHistoryContext);

  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      <RNText style={{ fontWeight: '500' }}>
        Hạn mức tín dụng: {formatNumber(initialAmount, true)}
      </RNText>
      {currentStatement.month ? <PaymentDue /> : <CurrentBalance />}
    </View>
  );
}
export default memo(Summary, isEqual);
