import { Platform } from 'react-native';
import { isPlainRecord } from '../../utils/record';
import { NotificationError, type NotificationOperation } from '../shared/notification.error';
import type {
  NotificationPermission,
  NotificationPermissionStatus,
} from '../shared/notification.types';
import { getAndroidChannel } from './notification.channel';
import { runNotificationOperation } from './notification.operation';
import { loadNotificationProvider } from './notification.provider';

const UNAVAILABLE: NotificationPermission = Object.freeze({
  status: 'unavailable',
  canAskAgain: false,
  allowsAlert: null,
  allowsSound: null,
});

function readCapability(value: unknown): boolean | null {
  if (value == null) return null;
  if (typeof value === 'boolean') return value;
  throw new Error('Invalid notification permission capability.');
}

function normalizePermission(
  response: unknown,
  iosStatus: typeof import('expo-notifications').IosAuthorizationStatus,
): NotificationPermission {
  if (!isPlainRecord(response) || typeof response.canAskAgain !== 'boolean') {
    throw new Error('Invalid notification permission response.');
  }

  const { canAskAgain } = response;
  if (Platform.OS === 'ios') {
    const { ios } = response;
    if (!isPlainRecord(ios)) throw new Error('Missing iOS notification permission details.');

    let status: NotificationPermissionStatus;
    switch (ios.status) {
      case iosStatus.NOT_DETERMINED:
        status = 'undetermined';
        break;
      case iosStatus.DENIED:
        status = 'denied';
        break;
      case iosStatus.AUTHORIZED:
        status = 'granted';
        break;
      case iosStatus.PROVISIONAL:
        status = 'provisional';
        break;
      case iosStatus.EPHEMERAL:
        status = 'ephemeral';
        break;
      default:
        throw new Error('Unknown iOS notification authorization.');
    }
    return {
      status,
      canAskAgain,
      allowsAlert: readCapability(ios.allowsAlert),
      allowsSound: readCapability(ios.allowsSound),
    };
  }

  const { status, granted } = response;
  if (
    typeof granted !== 'boolean' ||
    (status !== 'undetermined' && status !== 'denied' && status !== 'granted') ||
    (status === 'granted' && !granted)
  ) {
    throw new Error('Unknown Android notification authorization.');
  }
  // Device and channel preferences govern Android presentation.
  return { status, canAskAgain, allowsAlert: null, allowsSound: null };
}

async function readPermission(): Promise<NotificationPermission> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return UNAVAILABLE;

  const notifications = loadNotificationProvider();
  const response = await notifications.getPermissionsAsync();
  return normalizePermission(response, notifications.IosAuthorizationStatus);
}

export function getNotificationPermissions(): Promise<NotificationPermission> {
  return runNotificationOperation('checkPermission', 'PERMISSION_CHECK_FAILED', readPermission);
}

export function requestNotificationPermissions(): Promise<NotificationPermission> {
  return runNotificationOperation('requestPermission', 'PERMISSION_REQUEST_FAILED', async () => {
    if (Platform.OS !== 'ios' && Platform.OS !== 'android') return UNAVAILABLE;

    const notifications = loadNotificationProvider();
    await getAndroidChannel(false);
    const response = await notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
      android: {},
    });
    return normalizePermission(response, notifications.IosAuthorizationStatus);
  });
}

export async function requireNotificationPermission(
  operation: Extract<NotificationOperation, 'display' | 'schedule'>,
): Promise<void> {
  let permission: NotificationPermission;
  try {
    permission = await readPermission();
  } catch (cause) {
    throw new NotificationError('PERMISSION_CHECK_FAILED', 'checkPermission', cause);
  }

  if (
    permission.status !== 'granted' &&
    permission.status !== 'provisional' &&
    permission.status !== 'ephemeral'
  ) {
    throw new NotificationError('PERMISSION_DENIED', operation);
  }
}
