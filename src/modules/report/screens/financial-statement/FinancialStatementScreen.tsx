import { useAuthStore } from 'features/Auth/store/auth.store';
import { useFinancialStatementStore } from '../../store/financial-statement.store';
import { useCallback } from 'react';
import type { AccountScreenActions } from 'modules/account/types';
import { View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import RNSegmentedControl from 'ui/components/SegmentedControl';
import { useCustomTheme } from 'resources/theme';
import { reportLocalQuery } from '../../repositories/local/report.repository';
import { convertDebtLoanData, convertFinancialData } from './utils/financial-statement';
import PieChart from './components/PieChart';
import CategoryDetail from './components/CategoryDetail';
import TotalAmount from './components/TotalAmount';
import styles from './styles';

function FinanceStatement({ accountActions }: { accountActions: AccountScreenActions }) {
  const { colors } = useCustomTheme();
  const setViewType = useFinancialStatementStore((state) => state.setViewType);
  const setDataSummary = useFinancialStatementStore((state) => state.setDataSummary);
  const isOwnedViewType = useFinancialStatementStore((state) => state.isOwnedViewType);
  const isRefreshData = useFinancialStatementStore((state) => state.refreshData);

  useFocusEffect(
    useCallback(() => {
      const session = useAuthStore.getState();
      let active = true;
      Promise.all([
        reportLocalQuery.queryAccountStatement({ isDebt: isOwnedViewType }),
        reportLocalQuery.queryGetDebtLoanList({ isDebt: isOwnedViewType }),
      ]).then((res) => {
        if (!active || session !== useAuthStore.getState()) return;
        const groupData = convertFinancialData(res[0], isOwnedViewType);
        const groupDebtLoan = convertDebtLoanData(res[1], isOwnedViewType);
        setDataSummary([...groupData, ...groupDebtLoan]);
      }).catch(() => {
        if (active && session === useAuthStore.getState()) setDataSummary([]);
      });
      return () => { active = false; };
    }, [isOwnedViewType, isRefreshData, setDataSummary]),
  );

  const onChangeViewType = (index: any) => {
    setViewType(!!!index);
  };

  return (
    <View style={styles.container}>
      <TotalAmount />
      <RNSegmentedControl
        values={['Sở hữu', 'Dư nợ']}
        onChange={onChangeViewType}
        tintColor={colors.background}
      />
      <PieChart />
      <CategoryDetail accountActions={accountActions} />
    </View>
  );
}

export default FinanceStatement;
