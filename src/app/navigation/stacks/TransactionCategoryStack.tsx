import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ROUTES } from 'app/navigation/constants/routes';
import { HEADER_TITLE_FONT_SIZE } from 'resources/theme/constants';
import UpdateTransactionCategory from 'modules/category/screens/update-category';
import ParentList from 'modules/category/screens/parent-list';
import IconSelect from 'modules/category/screens/icon-select';
import type { TransactionCategoryParams } from 'app/navigation/types';
import TransactionCategoryTaBBar from 'app/navigation/tabs/TransactionCategoryTabs';

//set up routes
const TransactionCategoryStack = createNativeStackNavigator<TransactionCategoryParams>();

function TransactionCategoryNavigation() {
  return (
    <TransactionCategoryStack.Navigator
      screenOptions={{
        headerTitleStyle: {
          fontSize: HEADER_TITLE_FONT_SIZE,
        },
      }}
      initialRouteName={ROUTES.TRANSACTION_CATEGORY_TABS}
    >
      <TransactionCategoryStack.Screen
        name={ROUTES.TRANSACTION_CATEGORY_TABS}
        component={TransactionCategoryTaBBar}
        options={{
          headerTitleStyle: {
            fontSize: HEADER_TITLE_FONT_SIZE,
          },
        }}
      />
      <TransactionCategoryStack.Screen
        name={ROUTES.UPDATE_TRANSACTION_CATEGORY}
        options={({ route }) => ({
          title:
            route.params && 'transactionCategoryId' in route.params
              ? 'Sửa danh mục'
              : 'Thêm danh mục',
        })}
        component={UpdateTransactionCategory}
      />
      <TransactionCategoryStack.Screen
        name={ROUTES.PARENT_LIST}
        options={{
          title: 'Chọn nhóm',
        }}
        component={ParentList}
      />
      <TransactionCategoryStack.Screen
        name={ROUTES.ICON_SELECT}
        options={{
          title: 'Chọn icon',
        }}
        component={IconSelect}
      />
    </TransactionCategoryStack.Navigator>
  );
}

export default TransactionCategoryNavigation;
