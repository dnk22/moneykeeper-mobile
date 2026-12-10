import { useContext } from 'react';
import { View } from 'react-native';

import { useNavigation } from '@react-navigation/native';
import { ROUTES } from 'app/navigation/constants/routes';
import TouchableHighlightComponent from 'ui/components/TouchableHighlight';
import PressableHaptic from 'ui/components/PressableHaptic';
import RNText from 'ui/components/Text';
import { useCustomTheme } from 'resources/theme';
import { formatNumber } from 'core/utils/math';
import type { AccountParamListProps } from 'app/navigation/types';
import { ACCOUNT_CATEGORY_ID } from '../../../../constants/account.constants';
import { AccountContext } from '../../context';
import type { TAccount } from '../../../../types/account.types';
import { More } from 'iconsax-react-native';
import ImageComponent from 'ui/components/ImageComponent';
import styles from './styles';

type ItemProps = {
  account: TAccount;
};

function AccountItem({ account }: ItemProps) {
  const { colors } = useCustomTheme();
  const { onActionPress } = useContext(AccountContext);
  const navigation = useNavigation<AccountParamListProps['navigation']>();

  const onHandleItemPress = () => {
    const { id, accountName, accountTypeId } = account;
    if (!id) return;

    switch (accountTypeId) {
      case ACCOUNT_CATEGORY_ID.CREDITCARD:
        navigation.navigate(ROUTES.ACCOUNT_CREDIT_CARD_DETAIL, {
          accountId: id,
          accountName,
          initialAmount: account.closingAmount ?? 0,
        });
        break;
      default:
        navigation.navigate(ROUTES.ACCOUNT_NORMAL_DETAIL, { accountId: id, accountName });
        break;
    }
  };

  return (
    <TouchableHighlightComponent onPress={onHandleItemPress}>
      <View style={[styles.itemContainer, { backgroundColor: colors.surface }]}>
        <View style={styles.itemContent}>
          <ImageComponent name={account.accountLogo} style={styles.itemIcon} />
          <RNText numberOfLines={1} fontSize={16} style={styles.itemTitle}>
            {account.accountName}
          </RNText>
          <PressableHaptic style={styles.itemAction} onPress={() => onActionPress(account)}>
            <More size="24" color={colors.text} />
          </PressableHaptic>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.divider }]} />
        <View style={styles.itemFooter}>
          <RNText color={colors.textSecondary} fontSize={12}>
            Số dư hiện tại
          </RNText>
          <RNText
            numberOfLines={1}
            fontSize={14}
            style={styles.itemSubTitle}
            color={(account.closingAmount ?? 0) < 0 ? 'red' : colors.text}
          >
            {formatNumber(account.closingAmount ?? undefined, true)}
          </RNText>
        </View>
      </View>
    </TouchableHighlightComponent>
  );
}
export default AccountItem;
