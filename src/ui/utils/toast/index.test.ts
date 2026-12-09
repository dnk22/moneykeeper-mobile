import Toast from 'react-native-toast-message';
import HapticFeedback, { HapticFeedbackTypes } from 'react-native-haptic-feedback';
import { showToast } from './index';

jest.mock('react-native-toast-message', () => ({
  __esModule: true,
  default: { show: jest.fn() },
}));

beforeEach(() => jest.clearAllMocks());

it.each([
  ['success', HapticFeedbackTypes.notificationSuccess, 'Thành công!'],
  ['error', HapticFeedbackTypes.notificationError, 'Lỗi!'],
  ['info', HapticFeedbackTypes.selection, 'Thành công!'],
])('keeps the %s defaults and matching feedback', (type, feedback, text1) => {
  showToast({ type, text2: 'Chi tiết' });

  expect(HapticFeedback.trigger).toHaveBeenCalledWith(feedback, {
    enableVibrateFallback: true,
    ignoreAndroidSystemSettings: false,
  });
  expect(Toast.show).toHaveBeenCalledWith({
    type,
    text1,
    text2: 'Chi tiết',
    position: 'top',
    topOffset: 42,
    visibilityTime: 1500,
    autoHide: true,
  });
});

it('keeps supplied display props and lets the offset override its default', () => {
  const onPress = jest.fn();
  showToast({
    type: 'info',
    text1: 'Tùy chọn',
    position: 'bottom',
    topOffset: 12,
    visibilityTime: 2500,
    autoHide: false,
    onPress,
  });

  expect(Toast.show).toHaveBeenCalledWith({
    type: 'info',
    text1: 'Tùy chọn',
    text2: undefined,
    position: 'bottom',
    topOffset: 12,
    visibilityTime: 2500,
    autoHide: false,
    onPress,
  });
});
