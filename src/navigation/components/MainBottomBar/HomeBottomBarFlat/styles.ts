import { StyleSheet } from 'react-native';
import { SCREEN_WIDTH } from 'ui/utils/dimensions';
import { bottomBarFlatHeight } from 'app/navigation/constants/bottom-bar.constants';

const styles = StyleSheet.create({
  tabBar: {
    height: bottomBarFlatHeight,
    borderTopWidth: 1,
  },
  activeBackground: {
    position: 'absolute',
  },
  tabBarContainer: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
  },
  component: {
    height: 80,
    position: 'relative',
    width: SCREEN_WIDTH / 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemActive: {
    position: 'absolute',
    width: '100%',
    height: 4,
    top: 0,
    borderBottomStartRadius: 10,
    borderBottomEndRadius: 10,
  },
  icon: {
    marginBottom: 4,
  },
  circle: {
    width: 48,
    height: 48,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

export default styles;
