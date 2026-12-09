import ReactNativeHapticFeedback, { HapticFeedbackTypes } from 'react-native-haptic-feedback';

const hapticOptions = {
  enableVibrateFallback: true,
  ignoreAndroidSystemSettings: false,
};

// Hàm gọi phản hồi xúc giác
export const hapticFeedback = (type: HapticFeedbackTypes = HapticFeedbackTypes.selection) => {
  ReactNativeHapticFeedback.trigger(type, hapticOptions);
};
