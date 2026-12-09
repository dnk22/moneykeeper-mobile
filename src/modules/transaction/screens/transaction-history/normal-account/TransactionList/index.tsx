import { useTransactionStore } from '../../../../store/transaction.store';
import React, { useCallback, useState } from 'react';
import VirtualizedListComponent from 'ui/components/VirtualizedList';
import { useFocusEffect } from '@react-navigation/native';
import { transactionLocalQuery } from '../../../../repositories/local/transaction.repository';
import HeaderItem from './HeaderItem';

type TransactionListProps = {
  accountId: string;
};
type DataProps = {
  date: string;
};

function TransactionList({ accountId }: TransactionListProps) {
  const refreshTransactionHistory = useTransactionStore((state) => state.refreshVersion);
  const [data, setData] = useState<DataProps[]>([]);

  useFocusEffect(
    useCallback(() => {
      fetchTransactionLisGroupByDate();
    }, [accountId, refreshTransactionHistory]),
  );

  const fetchTransactionLisGroupByDate = () => {
    transactionLocalQuery.getUniqueTransactionDates(accountId).then((res) => {
      setData(res || []);
    });
  };

  const renderItem = ({ item }: { item: DataProps }) => {
    const { date } = item;
    return (
      <HeaderItem
        date={date}
        accountId={accountId}
        reload={refreshTransactionHistory}
        onRefreshDate={fetchTransactionLisGroupByDate}
      />
    );
  };

  return <VirtualizedListComponent data={data} renderItem={renderItem} id="date" />;
}

export default TransactionList;
