import { useSettingsStore } from 'features/Settings/store/settings.store';
import { GestureResponderEvent, Pressable, View } from 'react-native';
import Text from 'ui/components/Text';
import CheckboxComponent from 'ui/components/Checkbox';
import Switch from 'ui/components/Switch';
import FastImage from '@d11/react-native-fast-image';
import switchTheme from 'react-native-theme-switch-animation';
import { useCustomTheme } from 'resources/theme';
import { TonBoardingConfig } from 'features/Settings/store/settings.types';
import { light, dark } from 'assets/images/common';
import { commonStyle, themeStyles } from './styles';

function ThemeSelect() {
  const updateSettings = useSettingsStore((state) => state.updateSettings);
  const { colors } = useCustomTheme();
  const { auto, darkMode } = useSettingsStore((state) => state.settings.appearance);

  const onSelectTheme = (config: Partial<TonBoardingConfig['appearance']>) => {
    updateSettings({ appearance: config });
  };

  const onHandleUpdateTheme = (e: GestureResponderEvent, newTheme: any) => {
    if (auto) return;
    const { pageX = 0, pageY = 0 } = e.nativeEvent;
    switchTheme({
      switchThemeFunction: () => {
        onSelectTheme(newTheme);
      },
      animationConfig: {
        type: newTheme.color ? 'fade' : 'circular',
        duration: 600,
        startingPoint: {
          cx: pageX,
          cy: pageY,
        },
      },
    });
  };

  return (
    <View style={themeStyles.container}>
      <Text fontSize={26} style={commonStyle.title}>
        Chọn giao diện hiển thị
      </Text>
      <View style={themeStyles.form}>
        <View style={[themeStyles.column, { opacity: auto ? 0.6 : 1 }]}>
          <Pressable
            style={themeStyles.imageContainer}
            onPress={(e) =>
              onHandleUpdateTheme(e, {
                auto: false,
                darkMode: false,
              })
            }
          >
            <FastImage
              defaultSource={light}
              source={light}
              style={themeStyles.image}
              resizeMode="stretch"
            />
          </Pressable>
          <CheckboxComponent type="radio" check={!darkMode} />
        </View>
        <View style={[themeStyles.column, { opacity: auto ? 0.6 : 1 }]}>
          <Pressable
            style={themeStyles.imageContainer}
            onPress={(e) =>
              onHandleUpdateTheme(e, {
                auto: false,
                darkMode: true,
              })
            }
          >
            <FastImage
              defaultSource={dark}
              source={dark}
              style={themeStyles.image}
              resizeMode="stretch"
            />
          </Pressable>
          <CheckboxComponent type="radio" check={darkMode} />
        </View>
      </View>
      <View style={[themeStyles.item, { backgroundColor: colors.surface }]}>
        <Text>Tự động</Text>
        <Switch
          value={auto}
          onValueChange={(value) => {
            onSelectTheme({
              auto: value,
            });
          }}
        />
      </View>
    </View>
  );
}

export default ThemeSelect;
