import { useSettingsStore } from 'modules/settings/store';
import React, { useCallback, useMemo } from 'react';
import { View } from 'react-native';
import RNText from 'ui/components/Text';
import { useCustomTheme } from 'resources/theme';
import { formatDateStringLocal, formatDayOfTheWeek } from 'core/utils/date';
import isArray from 'lodash/isArray';
import size from 'lodash/size';
import { formatNumber } from 'core/utils/math';
import { TRANSACTION_TYPE } from '../../../../../constants/transaction.constants';
import {
  PARENT_ITEM_TRANSACTION_HEIGHT,
  MARGIN_TOP,
  CHILD_ITEM_TRANSACTION_HEIGHT,
} from '../../../../../constants/transaction-history.dimensions';
import type { GroupedTransactionProps } from '../../../../../types/transaction.types';
import TransactionItem from '../TransactionItem';
import styles from './styles';

function HeaderItem({ transaction }: { transaction: GroupedTransactionProps }) {
  const { colors } = useCustomTheme();
  const { date, data = [] } = transaction;
  const { display } = useSettingsStore((state) => state.settings.transactions);
  const formatDate = useCallback((format: string) => formatDateStringLocal(date, format), [date]);
  const transactionLength = size(data);

  const parentLineHeight = useMemo(
    () =>
      CHILD_ITEM_TRANSACTION_HEIGHT * (transactionLength - 1) +
      MARGIN_TOP * transactionLength +
      CHILD_ITEM_TRANSACTION_HEIGHT / 2,
    [transactionLength],
  );

  const getTotalMoneyInDay = (type: TRANSACTION_TYPE, show?: boolean) => {
    let total = 0;
    if (!show) {
      return total;
    }
    transaction.data
      .filter((item) => (type === TRANSACTION_TYPE.INCOME ? (item.amount ?? 0) > 0 : (item.amount ?? 0) < 0))
      .forEach((item) => {
        total += item.amount ?? 0;
      });
    return total;
  };

  return (
    <>
      {/* <View style={[styles.statementSeparator, { backgroundColor: colors.primary }]}>
        <RNText color="#ffffff">haah</RNText>
        <RNText color="#ffffff">
          {formatNumber(getTotalMoneyInDay(TRANSACTION_TYPE.EXPENSE, display.expense), true)}
        </RNText>
      </View> */}
      <View style={styles.item}>
        {Boolean(transactionLength) && (
          <View
            style={[
              styles.parentLine,
              {
                height: parentLineHeight,
              },
            ]}
          />
        )}
        <View
          style={[
            styles.header,
            {
              backgroundColor: colors.surface,
              height: PARENT_ITEM_TRANSACTION_HEIGHT,
            },
          ]}
        >
          <View>
            <RNText fontSize={30} style={styles.day}>
              {formatDate('dd')}
            </RNText>
          </View>
          <View>
            <RNText>{formatDayOfTheWeek(date)}</RNText>
            <RNText color="gray" fontSize={14}>
              {formatDate('MM/yyyy')}
            </RNText>
          </View>
          <View style={styles.dayExpense}>
            {!!getTotalMoneyInDay(TRANSACTION_TYPE.INCOME, display.income) && (
              <RNText color="green">
                {formatNumber(getTotalMoneyInDay(TRANSACTION_TYPE.INCOME, display.income), true)}
              </RNText>
            )}
            {!!getTotalMoneyInDay(TRANSACTION_TYPE.EXPENSE, display.expense) && (
              <RNText color="red">
                {formatNumber(getTotalMoneyInDay(TRANSACTION_TYPE.EXPENSE, display.expense), true)}
              </RNText>
            )}
          </View>
        </View>
        {isArray(data) &&
          data.map((item) => {
            return (
              <TransactionItem
                data={item}
                key={item.id}
                display={{ description: display.description, amount: display.amount }}
              />
            );
          })}
      </View>
    </>
  );
}

export default HeaderItem;
