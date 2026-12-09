import { useFinancialStatementStore } from 'features/Report/FinancialStatement/store/financial-statement.store';
import { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import FlatListComponent from 'ui/components/FlatList';
import RNText from 'ui/components/Text';
import { getTotalAmount } from 'utils/algorithm';
import { ItemSettingsModal } from 'modules/account/components';
import type { AccountScreenActions } from 'modules/account/types';
import type { TAccount } from 'modules/account/types';
import Item from './Item';
import { dataLevelProps } from '../types';

function Detail({ accountActions }: { accountActions: AccountScreenActions }) {
  const refreshStatement = useFinancialStatementStore((state) => state.refreshStatement);
  const [isShowModal, setIsShowModal] = useState(false);
  const currentAccountPressed = useRef<TAccount | any>(null);
  const accountSummary = useFinancialStatementStore((state) => state.dataSummary) || [];
  const isItemLevel2Selected = useFinancialStatementStore((state) => state.dataDetail) || [];

  /** filter data for level2 with accountName selected */
  const dataFormatted = useMemo(() => {
    const accountDetail =
      accountSummary &&
      accountSummary.find((item) => item.accountName === isItemLevel2Selected)?.data;
    if (!accountDetail || !accountDetail.length) {
      return [];
    }
    return accountDetail;
  }, [accountSummary, isItemLevel2Selected]);

  const totalCurrentAccount = useMemo(() => {
    return getTotalAmount(dataFormatted);
  }, [dataFormatted]);

  const onToggleModal = () => {
    setIsShowModal(!isShowModal);
  };

  const onActionPress = (item: dataLevelProps) => {
    currentAccountPressed.current = item;
    onToggleModal();
  };

  const renderItem = ({ item, index }: { item: dataLevelProps; index: number }) => {
    return (
      <Item
        item={item}
        index={index}
        totalAmount={totalCurrentAccount}
        onActionPress={onActionPress}
      />
    );
  };

  const onActionDone = () => {
    refreshStatement();
  };

  return (
    <View style={{ flex: 1, marginTop: 10 }}>
      <RNText>{dataFormatted[0]?.title}</RNText>
      <FlatListComponent
        gap={0}
        data={dataFormatted}
        renderItem={renderItem}
        maintainVisibleContentPosition={{ disabled: true }}
      />
      <ItemSettingsModal
        actions={accountActions}
        isShowModal={isShowModal}
        onToggleModal={onToggleModal}
        currentAccount={currentAccountPressed.current}
        onRefresh={onActionDone}
      />
    </View>
  );
}
export default Detail;
