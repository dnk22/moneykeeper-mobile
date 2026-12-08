/* eslint-env jest */

jest.mock('react-native-haptic-feedback', () => ({
  __esModule: true,
  default: { trigger: jest.fn() },
  HapticFeedbackTypes: {
    selection: 'selection',
    notificationSuccess: 'notificationSuccess',
    notificationError: 'notificationError',
  },
}));

jest.mock('@d11/react-native-fast-image', () => ({
  __esModule: true,
  default: require('react-native').Image,
}));

jest.mock('@react-native-menu/menu', () => ({
  MenuView: require('react-native').View,
}));
