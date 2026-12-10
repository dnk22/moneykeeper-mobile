import React, { useState } from 'react';
import { SafeAreaView } from 'react-native';
import { ROUTES } from 'app/navigation/constants/routes';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { useCustomTheme } from 'resources/theme';
import type { TransactionCategoryParamProps, TransactionCategoryTabsParams } from 'app/navigation/types';
import { TRANSACTION_CATEGORY_TYPE } from 'modules/category/constants';
import LendAndBorrowTab from 'modules/category/screens/lend-borrow';
import ExpenseIncomeTab from 'modules/category/screens/expense-income';
import Loading from 'ui/components/Loading';
import { CategoryContext } from 'modules/category/context';

const TabBar = createMaterialTopTabNavigator<TransactionCategoryTabsParams>();


function TransactionCategoryTabs({
  route,
}: {
  route: TransactionCategoryParamProps<typeof ROUTES.TRANSACTION_CATEGORY_TABS>['route'];
}) {
  const [isEditable, setUpdateMode] = useState<boolean>(false);
  const { colors } = useCustomTheme();
  const tabsHide = route.params?.tabsHide;

  return (
    <CategoryContext.Provider value={{ isEditable, setUpdateMode }}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }}>
        <TabBar.Navigator
          initialRouteName={ROUTES.EXPENSE_CATEGORY}
          tabBarPosition="bottom"
          screenOptions={{
            tabBarPressOpacity: 0.8,
            lazy: true,
            lazyPlaceholder: () => <Loading style={{ flex: 1 }} />,
            tabBarStyle: { backgroundColor: colors.surface },
            tabBarActiveTintColor: colors.primary,
            tabBarInactiveTintColor: colors.text,
            tabBarLabelStyle: {
              fontWeight: '500',
            },
          }}
        >
          {(!tabsHide || tabsHide === TRANSACTION_CATEGORY_TYPE.INCOME) && (
            <TabBar.Screen name={ROUTES.INCOME_CATEGORY} options={{ title: 'Danh mục thu' }}>
              {() => <ExpenseIncomeTab type={TRANSACTION_CATEGORY_TYPE.INCOME} />}
            </TabBar.Screen>
          )}
          {(tabsHide === TRANSACTION_CATEGORY_TYPE.EXPENSE || !tabsHide) && (
            <TabBar.Screen name={ROUTES.EXPENSE_CATEGORY} options={{ title: 'Danh mục chi' }}>
              {() => <ExpenseIncomeTab type={TRANSACTION_CATEGORY_TYPE.EXPENSE} />}
            </TabBar.Screen>
          )}
          {!isEditable && (
            <TabBar.Screen name={ROUTES.LEND_BORROW} options={{ title: 'Vay mượn' }}>
              {() => <LendAndBorrowTab />}
            </TabBar.Screen>
          )}
        </TabBar.Navigator>
      </SafeAreaView>
    </CategoryContext.Provider>
  );
}

export default TransactionCategoryTabs;
