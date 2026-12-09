import { Dimensions } from 'react-native';
// prettier-ignore
export const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
// Scale item base on screen width and screen height
// Guideline sizes are based on standard ~5" screen mobile device
// prettier-ignore
const [shortDimension, longDimension] = SCREEN_WIDTH < SCREEN_HEIGHT ? [SCREEN_WIDTH, SCREEN_HEIGHT] : [SCREEN_HEIGHT, SCREEN_WIDTH];
const guidelineBaseWidth = 350;
const guidelineBaseHeight = 680;
// prettier-ignore
const scale = (size: number) => (shortDimension / guidelineBaseWidth) * size;
// prettier-ignore
export const verticalScale = (size : number) => longDimension / guidelineBaseHeight * size;
// prettier-ignore
export const normalize = (size: number, factor = 0.5) => size + (scale(size) - size) * factor;

export const ModalNavigationHeaderBarDimensions = {
  headerBarHeight: normalize(50),
  titleFontSize: normalize(20),
};
