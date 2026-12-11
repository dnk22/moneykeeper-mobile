import { Platform } from 'react-native';
import { check, openSettings, PERMISSIONS, request, RESULTS } from 'react-native-permissions';
import * as permissionCore from '..';
import { checkPermission, usePhotoLibAddOnlyPermission } from '..';
import type { PermissionCapability } from '../shared/permission.types';
import { PermissionError } from '../shared/permission.error';
import { getPermissionStatus, openPermissionSettings, requestPermission } from '../permission.client';

jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('react-native-permissions', () => ({
  check: jest.fn(),
  request: jest.fn(),
  openSettings: jest.fn(),
  PERMISSIONS: {
    IOS: {
      CAMERA: 'ios.permission.CAMERA',
      CONTACTS: 'ios.permission.CONTACTS',
      FACE_ID: 'ios.permission.FACE_ID',
      PHOTO_LIBRARY: 'ios.permission.PHOTO_LIBRARY',
      PHOTO_LIBRARY_ADD_ONLY: 'ios.permission.PHOTO_LIBRARY_ADD_ONLY',
      REMINDERS: 'ios.permission.REMINDERS',
    },
  },
  RESULTS: {
    UNAVAILABLE: 'unavailable',
    DENIED: 'denied',
    BLOCKED: 'blocked',
    GRANTED: 'granted',
    LIMITED: 'limited',
  },
}));

const checkMock = jest.mocked(check);
const requestMock = jest.mocked(request);
const settingsMock = jest.mocked(openSettings);

beforeEach(() => {
  jest.resetAllMocks();
  (Platform as { OS: string }).OS = 'ios';
});

describe('Permission Core', () => {
  it.each(Object.values(RESULTS))('preserves native outcome %s without prompting', async (status) => {
    checkMock.mockResolvedValue(status);
    await expect(getPermissionStatus('contacts')).resolves.toBe(status);
    expect(checkMock).toHaveBeenCalledWith(PERMISSIONS.IOS.CONTACTS);
    expect(requestMock).not.toHaveBeenCalled();
    expect(settingsMock).not.toHaveBeenCalled();
  });

  it.each(Object.values(RESULTS))('preserves explicit request outcome %s', async (status) => {
    requestMock.mockResolvedValue(status);
    await expect(requestPermission('camera')).resolves.toBe(status);
    expect(requestMock).toHaveBeenCalledWith(PERMISSIONS.IOS.CAMERA);
    expect(checkMock).not.toHaveBeenCalled();
    expect(settingsMock).not.toHaveBeenCalled();
  });

  it.each([
    ['camera', PERMISSIONS.IOS.CAMERA],
    ['contacts', PERMISSIONS.IOS.CONTACTS],
    ['faceId', PERMISSIONS.IOS.FACE_ID],
    ['photoLibrary', PERMISSIONS.IOS.PHOTO_LIBRARY],
    ['photoLibraryAddOnly', PERMISSIONS.IOS.PHOTO_LIBRARY_ADD_ONLY],
    ['reminders', PERMISSIONS.IOS.REMINDERS],
  ] as const)('maps %s to its distinct native handler', async (capability, nativePermission) => {
    checkMock.mockResolvedValue(RESULTS.GRANTED);
    requestMock.mockResolvedValue(RESULTS.GRANTED);
    await expect(getPermissionStatus(capability)).resolves.toBe('granted');
    await expect(requestPermission(capability)).resolves.toBe('granted');
    expect(checkMock).toHaveBeenCalledWith(nativePermission);
    expect(requestMock).toHaveBeenCalledWith(nativePermission);
  });

  it('does not call an unconfigured calendar handler', async () => {
    await expect(getPermissionStatus('calendars')).resolves.toBe('unavailable');
    await expect(requestPermission('calendars')).resolves.toBe('unavailable');
    expect(checkMock).not.toHaveBeenCalled();
    expect(requestMock).not.toHaveBeenCalled();
  });

  it('does not invoke iOS permissions on Android', async () => {
    (Platform as { OS: string }).OS = 'android';
    await expect(getPermissionStatus('camera')).resolves.toBe('unavailable');
    await expect(requestPermission('contacts')).resolves.toBe('unavailable');
    expect(checkMock).not.toHaveBeenCalled();
    expect(requestMock).not.toHaveBeenCalled();
  });

  it.each(['unknown', '__proto__', 'constructor', ''])('rejects invalid capability %s', async (value) => {
    const invalid = value as PermissionCapability;
    await expect(getPermissionStatus(invalid)).rejects.toMatchObject({
      code: 'INVALID_PERMISSION', operation: 'check',
    });
    await expect(requestPermission(invalid)).rejects.toMatchObject({
      code: 'INVALID_PERMISSION', operation: 'request',
    });
    expect(checkMock).not.toHaveBeenCalled();
    expect(requestMock).not.toHaveBeenCalled();
  });

  it('rejects non-string capability values without coercing them into native permissions', async () => {
    const invalid = { toString: () => 'contacts' } as unknown as PermissionCapability;
    await expect(getPermissionStatus(invalid)).rejects.toMatchObject({ code: 'INVALID_PERMISSION' });
    expect(checkMock).not.toHaveBeenCalled();
  });

  it('rejects unknown provider statuses rather than assuming denial or grant', async () => {
    checkMock.mockResolvedValue('unexpected' as never);
    requestMock.mockResolvedValue(undefined as never);
    await expect(getPermissionStatus('contacts')).rejects.toMatchObject({
      code: 'INVALID_RESPONSE', operation: 'check',
    });
    await expect(requestPermission('contacts')).rejects.toMatchObject({
      code: 'INVALID_RESPONSE', operation: 'request',
    });
  });

  it('preserves native check failure as a scoped error with a safe message', async () => {
    const cause = new Error('private native diagnostic');
    checkMock.mockRejectedValue(cause);
    const pending = getPermissionStatus('contacts');
    await expect(pending).rejects.toBeInstanceOf(PermissionError);
    await expect(pending).rejects.toMatchObject({ code: 'CHECK_FAILED', operation: 'check', cause });
    await expect(pending).rejects.not.toThrow(cause.message);
  });

  it('preserves native request failure without retry or settings side effects', async () => {
    const cause = new Error('native failure');
    requestMock.mockRejectedValue(cause);
    await expect(requestPermission('contacts')).rejects.toMatchObject({
      code: 'REQUEST_FAILED', operation: 'request', cause,
    });
    expect(requestMock).toHaveBeenCalledTimes(1);
    expect(settingsMock).not.toHaveBeenCalled();
  });

  it('opens application settings explicitly', async () => {
    settingsMock.mockResolvedValue(undefined);
    await expect(openPermissionSettings()).resolves.toBeUndefined();
    expect(settingsMock).toHaveBeenCalledTimes(1);
    expect(checkMock).not.toHaveBeenCalled();
    expect(requestMock).not.toHaveBeenCalled();
  });

  it('preserves settings failure without leaking the original message', async () => {
    const cause = new Error('private settings detail');
    settingsMock.mockRejectedValue(cause);
    const pending = openPermissionSettings();
    await expect(pending).rejects.toMatchObject({
      code: 'SETTINGS_OPEN_FAILED', operation: 'openSettings', cause,
    });
    await expect(pending).rejects.not.toThrow(cause.message);
  });
});

describe('Deprecated compatibility surface', () => {
  it('forwards limited access only to the limited callback', async () => {
    const callbacks = [jest.fn(), jest.fn(), jest.fn(), jest.fn(), jest.fn()] as const;
    checkMock.mockResolvedValue(RESULTS.LIMITED);
    await checkPermission(PERMISSIONS.IOS.PHOTO_LIBRARY, ...callbacks);
    expect(callbacks[4]).toHaveBeenCalledTimes(1);
    for (const callback of callbacks.slice(0, 4)) expect(callback).not.toHaveBeenCalled();
  });

  it('propagates native check failure instead of reporting an authorization outcome', async () => {
    checkMock.mockRejectedValue(new Error('native failure'));
    await expect(checkPermission(PERMISSIONS.IOS.CONTACTS)).rejects.toMatchObject({
      code: 'CHECK_FAILED', operation: 'check',
    });
  });

  it('uses the add-only permission for the old photo-library helper', async () => {
    requestMock.mockResolvedValue(RESULTS.GRANTED);
    await expect(usePhotoLibAddOnlyPermission()).resolves.toBe('granted');
    expect(requestMock).toHaveBeenCalledWith(PERMISSIONS.IOS.PHOTO_LIBRARY_ADD_ONLY);
  });

  it('does not expose notification permissions through the general Permission Core', async () => {
    expect(permissionCore).not.toHaveProperty('checkNotification');
    const invalid = 'notifications' as PermissionCapability;
    await expect(getPermissionStatus(invalid)).rejects.toMatchObject({
      code: 'INVALID_PERMISSION', operation: 'check',
    });
    await expect(requestPermission(invalid)).rejects.toMatchObject({
      code: 'INVALID_PERMISSION', operation: 'request',
    });
    expect(checkMock).not.toHaveBeenCalled();
    expect(requestMock).not.toHaveBeenCalled();
  });
});
