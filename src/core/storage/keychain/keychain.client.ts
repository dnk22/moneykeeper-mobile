import {
  getGenericPassword,
  resetGenericPassword,
  setGenericPassword,
} from 'react-native-keychain';
import { normalizeStorageError, StorageError } from '../shared/storage.error';

const KEYCHAIN_USERNAME = 'username';

function isServiceResult(
  result: unknown,
  service: string,
): result is { service: string; storage: string } {
  return (
    typeof result === 'object' &&
    result !== null &&
    'service' in result &&
    result.service === service &&
    'storage' in result &&
    typeof result.storage === 'string' &&
    result.storage.length > 0
  );
}

export async function getSecureItem(service: string): Promise<string | undefined> {
  try {
    const credentials: unknown = await getGenericPassword({ service });
    if (credentials === false) return undefined;
    if (
      !isServiceResult(credentials, service) ||
      !('password' in credentials) ||
      typeof credentials.password !== 'string'
    ) {
      throw new StorageError('INVALID_DATA', 'read');
    }
    return credentials.password;
  } catch (cause) {
    throw normalizeStorageError(cause, 'READ_FAILED', 'read');
  }
}

export async function setSecureItem(service: string, value: string): Promise<void> {
  try {
    const result: unknown = await setGenericPassword(KEYCHAIN_USERNAME, value, { service });
    if (!isServiceResult(result, service)) {
      throw new StorageError('WRITE_FAILED', 'write');
    }
  } catch (cause) {
    throw normalizeStorageError(cause, 'WRITE_FAILED', 'write');
  }
}

export async function removeSecureItem(service: string): Promise<void> {
  try {
    // On iOS the SDK acknowledges an already-absent item as true, not false.
    if ((await resetGenericPassword({ service })) !== true) {
      throw new StorageError('REMOVE_FAILED', 'remove');
    }
  } catch (cause) {
    throw normalizeStorageError(cause, 'REMOVE_FAILED', 'remove');
  }
}
