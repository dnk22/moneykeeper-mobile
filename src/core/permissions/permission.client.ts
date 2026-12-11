import { Platform } from 'react-native';
import { check, openSettings, PERMISSIONS, request, RESULTS } from 'react-native-permissions';
import type { Permission } from 'react-native-permissions';
import { PermissionError } from './shared/permission.error';
import type { PermissionOperation } from './shared/permission.error';
import type { PermissionCapability, PermissionStatus } from './shared/permission.types';

// Only capabilities with a configured native handler are exposed on iOS.
// Calendars and Android integration require separate native configuration.
const IOS_PERMISSIONS = {
  camera: PERMISSIONS.IOS.CAMERA,
  contacts: PERMISSIONS.IOS.CONTACTS,
  faceId: PERMISSIONS.IOS.FACE_ID,
  photoLibrary: PERMISSIONS.IOS.PHOTO_LIBRARY,
  photoLibraryAddOnly: PERMISSIONS.IOS.PHOTO_LIBRARY_ADD_ONLY,
  calendars: undefined,
  reminders: PERMISSIONS.IOS.REMINDERS,
} satisfies Record<PermissionCapability, Permission | undefined>;

function resolvePermission(capability: PermissionCapability, operation: PermissionOperation) {
  if (typeof capability !== 'string' || !Object.prototype.hasOwnProperty.call(IOS_PERMISSIONS, capability)) {
    throw new PermissionError('INVALID_PERMISSION', operation);
  }
  return Platform.OS === 'ios' ? IOS_PERMISSIONS[capability] : undefined;
}

function normalizeStatus(status: unknown, operation: PermissionOperation): PermissionStatus {
  switch (status) {
    case RESULTS.UNAVAILABLE:
      return 'unavailable';
    case RESULTS.DENIED:
      return 'denied';
    case RESULTS.BLOCKED:
      return 'blocked';
    case RESULTS.GRANTED:
      return 'granted';
    case RESULTS.LIMITED:
      return 'limited';
    default:
      throw new PermissionError('INVALID_RESPONSE', operation);
  }
}

async function invokePermission(
  permission: Permission,
  operation: 'check' | 'request',
): Promise<PermissionStatus> {
  let status: unknown;
  try {
    status = await (operation === 'check' ? check(permission) : request(permission));
  } catch (cause) {
    throw new PermissionError(
      operation === 'check' ? 'CHECK_FAILED' : 'REQUEST_FAILED',
      operation,
      cause,
    );
  }
  return normalizeStatus(status, operation);
}

async function runPermission(
  capability: PermissionCapability,
  operation: 'check' | 'request',
): Promise<PermissionStatus> {
  const permission = resolvePermission(capability, operation);
  return permission === undefined ? 'unavailable' : invokePermission(permission, operation);
}

/** Internal compatibility adapter; not exported by the public entry. */
export function checkNativePermission(permission: Permission): Promise<PermissionStatus> {
  return invokePermission(permission, 'check');
}

/** Read the current native status without prompting. */
export function getPermissionStatus(capability: PermissionCapability): Promise<PermissionStatus> {
  return runPermission(capability, 'check');
}

/** Request a permission only when explicitly invoked by the caller. */
export function requestPermission(capability: PermissionCapability): Promise<PermissionStatus> {
  return runPermission(capability, 'request');
}

/** Open application settings only when explicitly invoked by the caller. */
export async function openPermissionSettings(): Promise<void> {
  try {
    await openSettings();
  } catch (cause) {
    throw new PermissionError('SETTINGS_OPEN_FAILED', 'openSettings', cause);
  }
}
