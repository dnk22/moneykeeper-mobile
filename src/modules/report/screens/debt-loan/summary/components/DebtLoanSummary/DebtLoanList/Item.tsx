import { useCategoryStore } from 'modules/category/store';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import RNText from 'ui/components/Text';

import type { ReportParamListProps } from 'app/navigation/types';
import { MATERIAL_COLOR } from 'ui/utils/palette.constants';
import { TRANSACTION_CATEGORY_TYPE, TRANSACTION_LEND_BORROW_NAME } from 'modules/category/constants';
import { formatNumber } from 'core/utils/math';
import type { DebtLoanTypes } from '../../../../../../types/debt-loan.types';
import { ROUTES } from 'app/navigation/constants/routes';

import { useCustomTheme } from 'resources/theme';
import { MenuAction, MenuView, NativeActionEvent } from '@react-native-menu/menu';
import PressableHaptic from 'ui/components/PressableHaptic';
import SvgIcon from 'ui/components/SvgIcon';
import TouchableHighlightComponent from 'ui/components/TouchableHighlight';
import styles from './styles';
import { showToast } from 'ui/utils/toast';

function Item({ data, index }: { data: DebtLoanTypes; index: number }) {
  const navigation =
    useNavigation<ReportParamListProps<typeof ROUTES.DEBT_LOAN_REPORT_DETAIL>['navigation']>();
  const { colors } = useCustomTheme();
  const lendBorrowData = useCategoryStore((state) => state.lendBorrowData);

  const menuData: MenuAction[] = [
    {
      id: String(data.value),
      title: formatNumber(Math.abs(data.value), true),
    },
    {
      id: '0',
      title: 'Số khác',
    },
  ];

  const onNavigationToDebtLoanDetail = () => {
    navigation.navigate(ROUTES.DEBT_LOAN_REPORT_DETAIL, {
      personName: data.relatedPerson,
      type: data.categoryType,
    });
  };

  const onHandlePressAction = ({ nativeEvent: { event } }: NativeActionEvent) => {
    // if type LEND get COLLECT_DEBTS , REPAYMENT else
    const categoryNameTarget = data.categoryType
      ? TRANSACTION_LEND_BORROW_NAME.REPAYMENT
      : TRANSACTION_LEND_BORROW_NAME.COLLECT_DEBTS;
    const categoryId = Object.keys(lendBorrowData).find(
      (key) => lendBorrowData[key] === categoryNameTarget,
    );
    if (!categoryId) {
      showToast({ type: 'error', text2: 'Danh mục thu nợ hoặc trả nợ chưa có dữ liệu.' });
      return;
    }
    navigation.navigate(ROUTES.CREATE_TRANSACTION_FROM_ACCOUNT, {
      amount: +event,
      categoryId,
      relatedPerson: data.relatedPerson,
    });
  };

  return (
    <TouchableHighlightComponent
      style={styles.personContainer}
      onPress={onNavigationToDebtLoanDetail}
    >
      <View style={styles.item}>
        <View style={styles.col}>
          <View style={[styles.personLogo, { backgroundColor: MATERIAL_COLOR[index || 0] }]}>
            <RNText color="white">{String(data.relatedPerson).charAt(0)}</RNText>
          </View>
          <RNText style={styles.accountName}>{data.relatedPerson}</RNText>
        </View>
        <View style={styles.col}>
          <RNText fontSize={15} style={styles.amount}>
            {formatNumber(Math.abs(data.value), true)}
          </RNText>
          {!!data.value && (
            <PressableHaptic
              onPress={(e) => {
                e.stopPropagation();
              }}
            >
              <MenuView
                title={
                  data.categoryType === TRANSACTION_CATEGORY_TYPE.EXPENSE ? 'Thu nợ' : 'Trả nợ'
                }
                onPressAction={onHandlePressAction}
                actions={menuData}
              >
                <View style={[styles.actionButton, { backgroundColor: colors.primary }]}>
                  <SvgIcon
                    name={
                      data.categoryType === TRANSACTION_CATEGORY_TYPE.EXPENSE ? 'payIn' : 'payOut'
                    }
                    size={24}
                    color="white"
                  />
                </View>
              </MenuView>
            </PressableHaptic>
          )}
        </View>
      </View>
    </TouchableHighlightComponent>
  );
  ``;
}
export default Item;
