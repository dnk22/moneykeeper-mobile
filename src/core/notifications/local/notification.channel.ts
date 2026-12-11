import { Platform } from 'react-native';
import { loadNotificationProvider } from './notification.provider';

const SOUND_CHANNEL = 'moneykeeper-local-sound';
const SILENT_CHANNEL = 'moneykeeper-local-silent';

export async function getAndroidChannel(sound: boolean): Promise<string | undefined> {
  if (Platform.OS !== 'android') return undefined;

  const notifications = loadNotificationProvider();
  const id = sound ? SOUND_CHANNEL : SILENT_CHANNEL;
  const existing = await notifications.getNotificationChannelAsync(id);
  if (existing === null) {
    const channel = await notifications.setNotificationChannelAsync(id, {
      name: sound ? 'Local notifications' : 'Silent local notifications',
      importance: sound
        ? notifications.AndroidImportance.DEFAULT
        : notifications.AndroidImportance.LOW,
      sound: sound ? 'default' : null,
      enableVibrate: sound,
      showBadge: false,
    });
    if (channel === null) throw new Error('The Android notification channel is unavailable.');
  }
  return id;
}
