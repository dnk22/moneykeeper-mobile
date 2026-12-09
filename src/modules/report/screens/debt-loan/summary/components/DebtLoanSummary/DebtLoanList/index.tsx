import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import debounce from 'lodash/debounce';
import RNText from 'ui/components/Text';
import FlatListComponent from 'ui/components/FlatList';
import { useCustomTheme } from 'resources/theme';
import type { DebtLoanTypes } from '../../../../../../types/debt-loan.types';
import Item from './Item';
import styles from './styles';
import PressableHaptic from 'ui/components/PressableHaptic';
import SvgIcon from 'ui/components/SvgIcon';

function DebtLoanList({ data }: { data: DebtLoanTypes[] }) {
  const { colors } = useCustomTheme();
  const [isViewActive, setIsViewActive] = useState(true);

  const { activeData, inActiveData } = useMemo(() => {
    const activeData = data.filter((item) => item.value !== 0);
    const inActiveData = data.filter((item) => item.value === 0);
    return { activeData, inActiveData };
  }, [data]);

  const renderItem = ({ item, index }: { item: any; index: number }) => {
    return <Item data={item} index={index} />;
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      <View style={styles.header}>
        <RNText style={styles.title}>{isViewActive ? 'Hiện tại' : 'Đã hoàn thành'}</RNText>
        <PressableHaptic
          onPress={debounce(() => setIsViewActive(!isViewActive), 200)}
          style={styles.iconSwapContainer}
        >
          <SvgIcon name="swap" size={24} color={colors.primary} />
        </PressableHaptic>
      </View>

      <View style={[styles.divider, { backgroundColor: colors.divider }]} />
      <View style={styles.content}>
        <FlatListComponent
          showSeparator
          data={isViewActive ? activeData : inActiveData}
          renderItem={renderItem}
        />
      </View>
    </View>
  );
}
export default DebtLoanList;
