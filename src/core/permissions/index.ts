import {
  Permission,
  check,
  RESULTS,
  checkNotifications,
} from 'react-native-permissions';

import { requestPermission } from './permission.client';
import type { PermissionStatus } from './shared/permission.types';

export { getPermissionStatus, requestPermission, openPermissionSettings } from './permission.client';
export { PermissionError } from './shared/permission.error';
export type { PermissionErrorCode, PermissionOperation } from './shared/permission.error';
export type { PermissionCapability, PermissionStatus } from './shared/permission.types';

// Deprecated compatibility surface; migrate callers to the typed API in their owning module.

export function checkPermission(
  permission: Permission,
  onUnAvailable?: () => void,
  onDenied?: () => void,
  onGranted?: () => void,
  onBlocked?: () => void,
  onLimited?: () => void,
) {
  return check(permission).then((result: PermissionStatus) => {
    switch (result) {
      case RESULTS.UNAVAILABLE:
        /*
         This feature is not available (on this device / in this context)
         */
        onUnAvailable && onUnAvailable();
        break;
      case RESULTS.DENIED:
        /*
         The permission has not been requested / is denied but requestable
         */
        onDenied && onDenied();
        break;
      case RESULTS.GRANTED:
        /*
        The permission is granted
         */
        onGranted && onGranted();
        break;
      case RESULTS.LIMITED:
        onLimited?.();
        break;
      case RESULTS.BLOCKED:
        /*
        The permission is denied and not requestable anymore
         */
        onBlocked && onBlocked();
        break;
    }
  });
}

export async function useCalendarsPermission() {
  return await requestPermission('calendars');
}

export async function useRemindersPermission() {
  return await requestPermission('reminders');
}

export async function useFaceIdPermission() {
  return await requestPermission('faceId');
}

export async function usePhotoLibPermission() {
  return await requestPermission('photoLibrary');
}

export async function usePhotoLibAddOnlyPermission() {
  return await requestPermission('photoLibraryAddOnly');
}

export async function checkNotification() {
  const { status } = await checkNotifications();
  return status;
}
