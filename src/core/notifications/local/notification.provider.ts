import { Platform } from 'react-native';

type NotificationProvider = typeof import('expo-notifications');

let provider: NotificationProvider | undefined;

export function loadNotificationProvider(): NotificationProvider {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
    throw new Error('Local notifications are unavailable on this platform.');
  }
  if (provider) return provider;

  const notifications: NotificationProvider = require('expo-notifications');

  // This SDK installs a default handler when it loads. Use its public API to remove it
  // before running an operation. Only explicit initialization sets the app handler.
  notifications.setNotificationHandler(null);
  provider = notifications;
  return notifications;
}
