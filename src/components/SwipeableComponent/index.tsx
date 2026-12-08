import { useCallback } from 'react';
import { View } from 'react-native';
import { LegacyRectButton } from 'react-native-gesture-handler';
import Swipeable, { type SwipeableProps } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import { BagCross } from 'iconsax-react-native';
import styles from './styles';

interface ISwipeableComponentProps extends SwipeableProps {
  children: React.ReactNode;
  onDelete?: () => void;
}

const ACTION_WIDTH = 80;

function DeleteAction({
  translation,
  onPress,
}: {
  translation: SharedValue<number>;
  onPress: () => void;
}) {
  const iconStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(translation.value, [-ACTION_WIDTH, 0], [1, 0], Extrapolation.CLAMP) },
    ],
  }));

  return (
    <View style={[styles.actionContainer, { width: ACTION_WIDTH }]}>
      <LegacyRectButton style={styles.rightAction} onPress={onPress}>
        <Animated.View style={iconStyle}>
          <BagCross size="32" color="#FF8A65" />
        </Animated.View>
      </LegacyRectButton>
    </View>
  );
}

function SwipeableComponent({
  children,
  onDelete,
  ...rest
}: ISwipeableComponentProps) {
  const renderRightActions = useCallback<NonNullable<SwipeableProps['renderRightActions']>>(
    (_progress, translation, swipeable) => (
      <DeleteAction
        translation={translation}
        onPress={() => {
          swipeable.close();
          onDelete?.();
        }}
      />
    ),
    [onDelete],
  );

  return (
    <Swipeable
      friction={2}
      leftThreshold={30}
      rightThreshold={40}
      renderRightActions={renderRightActions}
      {...rest}
    >
      {children}
    </Swipeable>
  );
}

export default SwipeableComponent;
