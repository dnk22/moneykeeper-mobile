import { useTransactionStore } from '../../../../../store/transaction.store';
import { memo, useRef } from 'react';
import { Alert, View } from 'react-native';
import isEqual from 'react-fast-compare';
import RNText from 'ui/components/Text';
import SwipeableComponent from 'ui/components/SwipeableComponent';
import TouchableHighlightComponent from 'ui/components/TouchableHighlight';
import ImageComponent from 'ui/components/ImageComponent';
import { useNavigation } from '@react-navigation/native';
import type { AccountParamListProps } from 'app/navigation/types';
import { ROUTES } from 'app/navigation/constants/routes';

import { useCustomTheme } from 'resources/theme';
import type { TTransactionListItem } from '../../../../../types/transaction.types';
import { deleteTransactionById } from '../../../../../services/transaction.service';
import { formatNumber } from 'core/utils/math';
import { showToast } from 'ui/utils/toast';
import { TRANSACTION_TYPE } from '../../../../../constants/transaction.constants';
import styles from './styles';

function TransactionItem({
  data,
  display,
}: {
  data: TTransactionListItem;
  display: Record<string, boolean>;
}) {
  const { colors } = useCustomTheme();
  const refreshTransactions = useTransactionStore((state) => state.refreshTransactions);
  const tapPosition = useRef<number>(0);
  const navigation = useNavigation<AccountParamListProps['navigation']>();

  const onTransactionItemPress = (e: any) => {
    if (e.nativeEvent.locationX === tapPosition.current) {
      navigation.navigate(ROUTES.CREATE_TRANSACTION_FROM_ACCOUNT, { transactionId: data?.id });
    }
  };

  const onOk = () => {
    if (data?.id) {
      deleteTransactionById(data.id)
        .then(({ success }) => {
          if (success) {
            refreshTransactions();
          }
        })
        .catch(({ error }) => {
          showToast({
            type: 'error',
            text2: error,
          });
        });
    }
  };

  const onConfirmDelete = () => {
    Alert.alert('Xác nhận xóa', 'Bạn có chắc muốn xóa?', [
      {
        text: 'Hủy bỏ',
        style: 'cancel',
      },
      { text: 'Đồng ý', style: 'destructive', onPress: () => onOk() },
    ]);
  };

  const onPressIn = ({ nativeEvent }: { nativeEvent: any }) => {
    tapPosition.current = nativeEvent.locationX;
  };

  const renderCategoryName = () => {
    switch (data.transactionType) {
      case TRANSACTION_TYPE.TRANSFER:
        return `Chuyển khoản ${(data.amount ?? 0) >= 0 ? 'từ' : 'tới'} ${data.accountName}`;
      case TRANSACTION_TYPE.ADJUSTMENT:
        return 'Cân bằng số dư';
      default:
        return data?.categoryName;
    }
  };

  const renderCategoryIcon = () => {
    switch (data.transactionType) {
      case TRANSACTION_TYPE.TRANSFER:
        return (data.amount ?? 0) >= 0 ? 'transferDown' : 'transferUp';
      default:
        return data.categoryIcon ?? undefined;
    }
  };

  return (
    <View style={styles.container}>
      <SwipeableComponent containerStyle={styles.swipe} onDelete={onConfirmDelete}>
        <TouchableHighlightComponent
          delayLongPress={100} // Leave room for a user to be able to click
          onLongPress={() => {
            tapPosition.current = 0;
          }} // A callback that does nothing
          onPressIn={onPressIn}
          onPressOut={onTransactionItemPress}
          style={{ borderRadius: 0 }}
        >
          <View style={[styles.record, { backgroundColor: colors.surface }]}>
            <View style={styles.transactionCategoryInfo}>
              <ImageComponent name={renderCategoryIcon()} />
              <View style={styles.detailInfo}>
                <RNText>{renderCategoryName()}</RNText>
                {display.description && data?.descriptions && (
                  <RNText color="gray" fontSize={11} style={styles.textDescription}>
                    {data?.descriptions}
                  </RNText>
                )}
              </View>
            </View>
            <View style={styles.amountInfo}>
              <RNText color={(data.amount ?? 0) < 0 ? 'red' : 'green'}>
                {formatNumber(Math.abs(data.amount ?? 0), true)}
              </RNText>
              {display.amount && (
                <RNText fontSize={13} color="gray">
                  {`(${formatNumber(data.closingAmount ?? undefined, true)})`}
                </RNText>
              )}
            </View>
          </View>
        </TouchableHighlightComponent>
      </SwipeableComponent>
      <View style={styles.childLine} />
    </View>
  );
}

export default memo(TransactionItem, isEqual);
