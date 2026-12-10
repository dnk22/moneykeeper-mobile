import { useSettingsStore } from 'modules/settings/store';
import { updateCategoriesConfig } from 'modules/settings/services/settings.service';
import { showToast } from 'ui/utils/toast';
import React, { memo, useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import isEqual from 'react-fast-compare';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import { MenuView, NativeActionEvent } from '@react-native-menu/menu';
import TouchableHighlightComponent from 'ui/components/TouchableHighlight';
import ImageComponent from 'ui/components/ImageComponent';
import Empty from 'ui/components/Empty';
import RNText from 'ui/components/Text';
import FlatListComponent from 'ui/components/FlatList';

import { useCustomTheme } from 'resources/theme';
import { TRANSACTION_CATEGORY_TYPE } from '../../../../constants/category.constants';
import { TTransactionsCategory } from '../../../../types/category.types';
import { ITEM_WIDTH } from '../../../../constants/category-ui.constants';
import type { TransactionCategoryParamProps } from 'app/navigation/types';
import { categoriesLocalQuery } from '../../../../repositories/local/category.repository';
import { CategoriesModel } from 'core/database/models';
import { ArrowRight2 } from 'iconsax-react-native';
import { mapTitle, MENU_DATA, VIEW_OPTION } from './const';
import styles from './styles';

function MostAndRecent({ type }: { type: TRANSACTION_CATEGORY_TYPE }) {
  const { colors } = useCustomTheme();
  const { params } = useRoute<any>();
  const navigation = useNavigation<TransactionCategoryParamProps['navigation']>();

  const { quickSelectBy = VIEW_OPTION.useCount } = useSettingsStore((state) => state.settings.categories);
  const [data, setData] = useState<CategoriesModel[]>([]);

  useFocusEffect(
    useCallback(() => {
      categoriesLocalQuery
        .getMostUsedOrRecentCategories({
          categoryType: type,
          column: quickSelectBy,
        })
        .then((res) => {
          setData(res);
        });
    }, [type, quickSelectBy]),
  );

  const onMenuChange = ({ nativeEvent: { event } }: NativeActionEvent) => {
    if (event === 'useCount' || event === 'lastUseAt') {
      void updateCategoriesConfig({ quickSelectBy: event }).catch(() => {
        showToast({ type: 'error', text2: 'Không thể lưu cài đặt danh mục. Vui lòng thử lại.' });
      });
    }
  };

  const onItemCategoryPress = (category: TTransactionsCategory) => {
    navigation.popTo(params.returnScreen, { categoryId: category.id });
  };

  const renderItem = ({ item }: { item: TTransactionsCategory }) => {
    return (
      <TouchableHighlightComponent
        style={{ padding: 2 }}
        onPress={() => onItemCategoryPress(item)}
        key={item.id}
      >
        <View style={[styles.itemChild, { width: ITEM_WIDTH }]}>
          <View style={styles.iconView}>
            <ImageComponent name={item.icon} size={22} />
          </View>
          <RNText numberOfLines={1} fontSize={12} style={{ opacity: 0.8 }}>
            {item.categoryName}
          </RNText>
        </View>
      </TouchableHighlightComponent>
    );
  };

  const renderActions = useMemo(() => {
    return MENU_DATA.map((x) => ({
      ...x,
      state: x.id === quickSelectBy ? ('on' as const) : ('off' as const),
    }));
  }, [quickSelectBy]);

  return (
    <View style={[styles.group, { backgroundColor: colors.surface }]}>
      <MenuView
        style={styles.selectAs}
        title="Chọn nhanh theo"
        onPressAction={onMenuChange}
        actions={renderActions}
      >
        <View style={styles.menu}>
          <RNText color={colors.primary}>{mapTitle[quickSelectBy]}</RNText>
          <ArrowRight2 size={16} color={colors.primaryVariant} />
        </View>
      </MenuView>
      <FlatListComponent data={data} horizontal renderItem={renderItem} />
      {!Boolean(data.length) && <Empty />}
    </View>
  );
}
export default memo(MostAndRecent, isEqual);
