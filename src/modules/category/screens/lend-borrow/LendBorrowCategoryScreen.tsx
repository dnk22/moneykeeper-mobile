import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { TTransactionsCategory } from '../../types/category.types';
import ParentItem from '../../components/ParentItem';
import FlatListComponent from 'ui/components/FlatList';
import { categoriesLocalQuery } from '../../repositories/local/category.repository';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { TransactionCategoryParamProps } from 'app/navigation/types';
import { mapTitle } from '../../constants/category-ui.constants';

function LendAndBorrowTab() {
  const navigation = useNavigation<TransactionCategoryParamProps['navigation']>();
  const { name } = useRoute<TransactionCategoryParamProps['route']>();

  const [data, setData] = useState<TTransactionsCategory[]>([]);

  useFocusEffect(
    useCallback(() => {
      // Set the header title and right button based on the current tab
      const parent = navigation.getParent();
      if (parent) {
        parent.setOptions({
          headerTitle: mapTitle[name],
          headerRight: () => <></>,
        });
      }
    }, []),
  );

  useEffect(() => {
    categoriesLocalQuery.getLendBorrowData().then((res) => setData(res));
  }, []);

  const renderItem = ({ item }: { item: TTransactionsCategory }) => {
    return <ParentItem data={item} />;
  };

  return (
    <View style={{ padding: 6, flex: 1 }}>
      <FlatListComponent data={data} renderItem={renderItem} />
    </View>
  );
}

export default LendAndBorrowTab;
