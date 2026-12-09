import { useFinancialStatementStore } from 'features/Report/FinancialStatement/store/financial-statement.store';
import { View } from 'react-native';
import RNText from 'ui/components/Text';
import ImageComponent from 'ui/components/ImageComponent';
import TouchableHighlightComponent from 'ui/components/TouchableHighlight';
import { formatNumber } from 'core/utils/math';
import { dataLevelProps } from '../types';
import styles from '../styles';

function AccountSummaryItem({ item, totalAmount }: { item: dataLevelProps; totalAmount: number }) {
  const setDataDetail = useFinancialStatementStore((state) => state.setDataDetail);
  const setPageView = useFinancialStatementStore((state) => state.setPageView);

  const percent = () => {
    return `${Number(((item.value / totalAmount) * 100).toFixed(2))}%`;
  };

  const openDetail = () => {
    setDataDetail(item.accountName || '');
    setPageView({ page: 1, resetLv2: false });
  };

  return (
    <TouchableHighlightComponent onPress={openDetail}>
      <View style={styles.item}>
        <View style={styles.col}>
          <ImageComponent name={item.logo} />
          <View style={styles.accountName}>
            <RNText style={styles.accountName}>{item.accountName || item.relatedPerson}</RNText>
            <RNText fontSize={13} preset="subTitle">
              Tổng số dư
            </RNText>
          </View>
        </View>
        <View style={[styles.accountName, styles.amountCol]}>
          <RNText fontSize={12} style={styles.amount} preset="subTitle">
            {percent()}
          </RNText>
          <RNText fontSize={15} style={styles.amount}>
            {formatNumber(item.value, true)}
          </RNText>
        </View>
      </View>
    </TouchableHighlightComponent>
  );
}
export default AccountSummaryItem;
