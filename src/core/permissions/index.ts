import { checkNotifications } from 'react-native-permissions';
import type { Permission } from 'react-native-permissions';
import { checkNativePermission, requestPermission } from './permission.client';

export { getPermissionStatus, requestPermission, openPermissionSettings } from './permission.client';
export { PermissionError } from './shared/permission.error';
export type { PermissionErrorCode, PermissionOperation } from './shared/permission.error';
export type { PermissionCapability, PermissionStatus } from './shared/permission.types';

/** @deprecated Use getPermissionStatus with an app-owned capability. */
export async function checkPermission(
  permission: Permission,
  onUnAvailable?: () => void,
  onDenied?: () => void,
  onGranted?: () => void,
  onBlocked?: () => void,
  onLimited?: () => void,
): Promise<void> {
  const status = await checkNativePermission(permission);
  switch (status) {
    case 'unavailable':
      onUnAvailable?.();
      break;
    case 'denied':
      onDenied?.();
      break;
    case 'granted':
      onGranted?.();
      break;
    case 'blocked':
      onBlocked?.();
      break;
    case 'limited':
      onLimited?.();
      break;
  }
}

/** @deprecated Use requestPermission('calendars'). */
export function useCalendarsPermission() {
  return requestPermission('calendars');
}

/** @deprecated Use requestPermission('reminders'). */
export function useRemindersPermission() {
  return requestPermission('reminders');
}

/** @deprecated Use requestPermission('faceId'). */
export function useFaceIdPermission() {
  return requestPermission('faceId');
}

/** @deprecated Use requestPermission('photoLibrary'). */
export function usePhotoLibPermission() {
  return requestPermission('photoLibrary');
}

/** @deprecated Use requestPermission('photoLibraryAddOnly'). */
export function usePhotoLibAddOnlyPermission() {
  return requestPermission('photoLibraryAddOnly');
}

export async function checkNotification() {
  const { status } = await checkNotifications();
  return status;
}
