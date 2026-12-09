import { useFinancialStatementStore } from 'features/Report/FinancialStatement/store/financial-statement.store';
import { useMemo } from 'react';
import { getTotalAmount } from 'utils/algorithm';
import FlatListComponent from 'ui/components/FlatList';
import Empty from 'ui/components/Empty';
import AccountSummaryItem from './Item';
import { dataLevelProps } from '../types';

function AccountSummary() {
  const data = useFinancialStatementStore((state) => state.dataSummary);

  const totalCurrentAccount = useMemo(() => {
    return getTotalAmount(data);
  }, [data]);

  const renderItem = ({ item }: { item: dataLevelProps }) => {
    return <AccountSummaryItem item={item} totalAmount={totalCurrentAccount} />;
  };

  return (
    <FlatListComponent
      id="accountName"
      data={data}
      showSeparator
      renderItem={renderItem}
      ListEmptyComponent={<Empty />}
    />
  );
}
export default AccountSummary;
