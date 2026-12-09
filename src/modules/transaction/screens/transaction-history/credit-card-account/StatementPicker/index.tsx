import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { FlatList, type FlatListInstance, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import RNText from 'ui/components/Text';
import BottomSheet, { TrueSheet } from 'ui/components/BottomSheetModal';
import PressableHaptic from 'ui/components/PressableHaptic';
import Empty from 'ui/components/Empty';
import SvgIcon from 'ui/components/SvgIcon';
import TouchableHighlightComponent from 'ui/components/TouchableHighlight';

import { formatDateLocal } from 'core/utils/date';
import { transactionLocalQuery } from '../../../../repositories/local/transaction.repository';
import { generateMonthlyStatements } from '../../../../utils/transaction-history';
import type { StatementViewProps } from '../../../../types/transaction.types';
import { TransactionHistoryContext } from '../context';
import styles from '../styles';

type StatementPickerProps = {
  onChange: (statement: StatementViewProps) => void;
};
const defaultStatement = {
  month: undefined,
};

function StatementPicker({ onChange }: StatementPickerProps) {
  const bottomSheetModalRef = useRef<TrueSheet>(null);
  const scrollableRef = useRef<FlatListInstance>(null);
  const { colors, accountId, statementInfo, refreshData } = useContext(TransactionHistoryContext);
  const [viewStatementList, setViewStatementList] = useState<StatementViewProps[]>([
    defaultStatement,
  ]);
  const [viewMonth, setViewMonth] = useState<StatementViewProps>(defaultStatement);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (!statementInfo) {
        setViewStatementList([defaultStatement]);
        return;
      }
      transactionLocalQuery.getUniqueTransactionDates(accountId).then((res) => {
        if (!active) return;
        const statements = res.length ? generateMonthlyStatements(res, statementInfo.statementDate) : [];
        setViewStatementList([defaultStatement, ...statements]);
      }).catch(() => {
        if (active) setViewStatementList([defaultStatement]);
      });
      return () => { active = false; };
    }, [accountId, refreshData, statementInfo]),
  );

  useEffect(() => {
    onChange(viewMonth);
  }, [viewMonth]);

  const onSelectStatement = (value: StatementViewProps) => {
    setViewMonth(value);
  };

  const keyExtractor = useCallback((item: StatementViewProps, index: number) => String(index), []);

  const renderItemStatement = ({ item }: { item: StatementViewProps }) => {
    const isItemAll = !item.month;
    return (
      <TouchableHighlightComponent
        onPress={() => {
          onSelectStatement(item);
          bottomSheetModalRef?.current?.dismiss();
        }}
      >
        <View style={styles.itemStatement}>
          <View style={styles.itemStatementMonth}>
            <RNText
              fontSize={isItemAll ? 16 : 14}
              style={{
                textTransform: 'capitalize',
                fontWeight: isItemAll ? '500' : 'normal',
              }}
              color={item.month === viewMonth.month ? colors.primary : colors.text}
            >
              {!isItemAll && item.month ? formatDateLocal(item.month, 'MMMM, yyyy') : 'Xem tất cả lịch sử'}
            </RNText>
          </View>
          <SvgIcon name="forward" preset="forwardLink" />
        </View>
      </TouchableHighlightComponent>
    );
  };

  return (
    <>
      <View style={styles.viewByMonth}>
        {Object.keys(viewMonth).length > 0 && (
          <View>
            <RNText fontSize={17} style={{ textTransform: 'capitalize', fontWeight: '500' }}>
              {viewMonth.month ? formatDateLocal(viewMonth.month, 'MMMM, yyyy') : 'Tất cả lịch sử'}
            </RNText>
            {viewMonth.month && viewMonth.startDate && viewMonth.endDate && (
              <RNText fontSize={10} style={{ fontStyle: 'italic' }} color="gray">
                {`(${formatDateLocal(viewMonth.startDate, 'dd/MM/yyyy')} - ${formatDateLocal(
                  viewMonth.endDate,
                  'dd/MM/yyyy',
                )})`}
              </RNText>
            )}
          </View>
        )}
        <PressableHaptic
          style={[styles.otherStatement, { backgroundColor: colors.primary }]}
          onPress={() => bottomSheetModalRef?.current?.present()}
        >
          <RNText color="white">Xem sao kê</RNText>
        </PressableHaptic>
      </View>
      <BottomSheet ref={bottomSheetModalRef} scrollableRef={scrollableRef}>
        <FlatList
          ref={scrollableRef}
          data={viewStatementList}
          initialNumToRender={8}
          renderItem={renderItemStatement}
          keyExtractor={keyExtractor}
          ListEmptyComponent={<Empty title="Chưa có kỳ sao kê nào!" />}
          ItemSeparatorComponent={({ highlighted }) => (
            <View
              style={[
                { height: 0.8, width: '90%', backgroundColor: colors.divider, alignSelf: 'center' },
                highlighted,
              ]}
            />
          )}
        />
      </BottomSheet>
    </>
  );
}
export default StatementPicker;
