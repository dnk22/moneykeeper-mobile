import type { AccountStatement } from 'modules/account/types';
import { accountLocalQuery } from 'modules/account/repositories/local';
import { useAccountStore } from 'modules/account/store';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { View } from 'react-native';
import { useCustomTheme } from 'resources/theme';
import { ROUTES } from 'app/navigation/constants/routes';
import type { AccountParamListProps } from 'app/navigation/types';
import ButtonText from 'ui/navigation/ButtonText';
import type { StatementViewProps } from '../../../types/transaction.types';
import { TransactionHistoryContext } from './context';
import Summary from './Summary';
import StatementPicker from './StatementPicker';
import TransactionList from './TransactionList';
import HeaderBarConfig from '../components/HeaderBarConfig';
import PressableHaptic from 'ui/components/PressableHaptic';
import SvgIcon from 'ui/components/SvgIcon';
import styles from './styles';

function CreditCardAccount({
  navigation,
  route,
}: AccountParamListProps<typeof ROUTES.ACCOUNT_CREDIT_CARD_DETAIL>) {
  const { params } = route;
  const { colors } = useCustomTheme();
  const storedStatement = useAccountStore((state) => state.accountStatementInfo[params.accountId]);
  const [accountStatement, setAccountStatement] = useState<(AccountStatement & { accountId: string }) | null>(null);

  useEffect(() => {
    if (storedStatement) return;
    let active = true;
    accountLocalQuery.getAccountById(params.accountId).then((account) => {
      if (active && account && account.creditCardStatementDay > 0) {
        setAccountStatement({
          accountId: params.accountId,
          statementDate: account.creditCardStatementDay,
          paymentDate: account.creditCardDayAfterStatement,
        });
      }
    }).catch(() => {
      if (active) setAccountStatement(null);
    });
    return () => { active = false; };
  }, [params.accountId, storedStatement]);

  const statementInfo = storedStatement ??
    (accountStatement?.accountId === params.accountId ? accountStatement : undefined);

  const [refreshData, setRefreshData] = useState<number>(0);
  const [statement, setStatement] = useState<StatementViewProps>({});
  const [isSelectMode, setIsSelectMode] = useState(false);

  // Use `setOptions` to update the button that submit form
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () =>
        isSelectMode ? (
          <ButtonText title="Xóa" onPress={onHandleDeleteMultiTransaction} />
        ) : (
          <HeaderBarConfig onPressSelectMode={onHandleSelectMode} />
        ),
    });
  }, [isSelectMode]);

  const onSelectStatement = (value: StatementViewProps) => {
    setStatement(value);
  };

  const onHandleDeleteMultiTransaction = () => {};

  const onHandleSelectMode = () => {
    setIsSelectMode(!isSelectMode);
  };

  const handleOnCreateTransaction = () => {
    navigation.navigate(ROUTES.CREATE_TRANSACTION_FROM_ACCOUNT, { accountId: params?.accountId });
  };

  const onRefreshData = () => {
    setRefreshData(refreshData + 1);
  };

  return (
    <View style={styles.container}>
      <TransactionHistoryContext.Provider
        value={{
          colors,
          refreshData,
          accountId: params.accountId,
          currentStatement: statement,
          statementInfo,
          onRefreshData,
        }}
      >
        <PressableHaptic
          style={[styles.createButton, { backgroundColor: colors.primary }]}
          onPress={handleOnCreateTransaction}
        >
          <SvgIcon name="add" size={30} color="white" />
        </PressableHaptic>
        <Summary />
        <StatementPicker onChange={onSelectStatement} />
        <TransactionList />
      </TransactionHistoryContext.Provider>
    </View>
  );
}
export default CreditCardAccount;
