import { useFinancialStatementStore } from 'features/Report/FinancialStatement/store/financial-statement.store';
import { useMemo, useRef, useState } from 'react';
import type { AccountScreenActions } from 'modules/account/types';
import { View } from 'react-native';
import { SceneMap, TabView } from 'react-native-tab-view';
import { SCREEN_WIDTH } from 'ui/utils/dimensions';
import Summary from './Summary';
import Detail from './Detail';
import styles from './styles';

function CategoryDetail({ accountActions }: { accountActions: AccountScreenActions }) {
  const renderScene = useMemo(() => SceneMap({
    root: Summary,
    detail: function DetailScene() {
      return <Detail accountActions={accountActions} />;
    },
  }), [accountActions]);
  const setPageView = useFinancialStatementStore((state) => state.setPageView);
  const index = useFinancialStatementStore((state) => state.pageView);
  const [routes] = useState([{ key: 'root' }, { key: 'detail' }]);
  const prevIndex = useRef(0);

  const setPageIndex = (page: number) => {
    // if go back to pager 1, delete data lv2 
    setPageView({ page, resetLv2: !!!prevIndex.current });
    prevIndex.current = page;
  };

  return (
    <View style={styles.detail}>
      <TabView
        swipeEnabled={index ? true : false}
        renderTabBar={() => undefined}
        navigationState={{ index, routes }}
        renderScene={renderScene}
        onIndexChange={setPageIndex}
        initialLayout={{ width: SCREEN_WIDTH }}
        sceneContainerStyle={{ paddingHorizontal: 5 }}
      />
    </View>
  );
}
export default CategoryDetail;
