import React, { useContext, useCallback } from 'react';
import { View } from 'react-native';
import { useCustomTheme } from 'resources/theme';
import { useNavigation } from '@react-navigation/native';
import { TTransactionsCategory } from '../../types/category.types';
import { ROUTES } from 'app/navigation/constants/routes';
import ShakeAnimation from 'resources/animations/Shake';
import TouchableHighlightComponent from 'ui/components/TouchableHighlight';
import ImageComponent from 'ui/components/ImageComponent';
import RNText from 'ui/components/Text';
import { CategoryContext } from '../../context/CategoryContext';
import type { TransactionCategoryParamProps } from 'app/navigation/types';
import { useMappingHelper } from '@shopify/flash-list';
import { ITEM_WIDTH } from '../../constants/category-ui.constants';
import isEqual from 'react-fast-compare';
import styles from './styles';

type ParentItemProps = {
  data: TTransactionsCategory & { children?: TTransactionsCategory[] };
};

function ParentItem({ data }: ParentItemProps) {
  const { getMappingKey } = useMappingHelper();
  const navigation = useNavigation<any>();
  const { colors } = useCustomTheme();
  const { isEditable } = useContext(CategoryContext) as { isEditable: boolean };

  const onItemCategoryPress = useCallback(
    (category: TTransactionsCategory) => {
      if (isEditable) {
        navigation.navigate(ROUTES.UPDATE_TRANSACTION_CATEGORY, {
          transactionCategoryId: category.id,
        });
      } else {
        const parent = navigation.getParent();
        if (parent) {
          // Find the TransactionCategory route
          const tabsParams = parent
            .getState()
            .routes.find((r) => r.name === ROUTES.TRANSACTION_CATEGORY_TABS)
            ?.params as TransactionCategoryParamProps<
            typeof ROUTES.TRANSACTION_CATEGORY_TABS
          >['route']['params'];

          // Get returnScreen from nested params
          const returnScreenValue = tabsParams?.returnScreen;
          if (returnScreenValue) {
            navigation.popTo(returnScreenValue, { categoryId: category.id });
          }
        }
      }
    },
    [isEditable, navigation],
  );

  const children = data?.children || [];

  return (
    <View style={[styles.group, { backgroundColor: colors.surface }]}>
      <TouchableHighlightComponent onPress={() => onItemCategoryPress(data)}>
        <View style={styles.itemHeader}>
          <ShakeAnimation isActiveAnim={isEditable}>
            <View style={styles.iconView}>
              <ImageComponent name={data.icon ?? undefined} size={22} />
            </View>
          </ShakeAnimation>
          <RNText numberOfLines={1} style={styles.headerTitle} fontSize={18}>
            {data.categoryName}
          </RNText>
        </View>
      </TouchableHighlightComponent>

      {children.length > 0 && (
        <View style={[styles.divider, { backgroundColor: colors.divider }]} />
      )}

      <View style={styles.childView}>
        {children.map((child, index) => (
          <TouchableHighlightComponent
            key={getMappingKey(child.id, index)}
            style={styles.childContent}
            onPress={() => onItemCategoryPress(child)}
          >
            <View style={[styles.itemChild, { width: ITEM_WIDTH }]}>
              <ShakeAnimation isActiveAnim={isEditable}>
                <View style={styles.iconView}>
                  <ImageComponent name={child.icon ?? undefined} size={22} />
                </View>
              </ShakeAnimation>
              <RNText numberOfLines={1} fontSize={12} style={{ opacity: 0.8 }}>
                {child.categoryName}
              </RNText>
            </View>
          </TouchableHighlightComponent>
        ))}
      </View>
    </View>
  );
}

export default React.memo(ParentItem, isEqual);
