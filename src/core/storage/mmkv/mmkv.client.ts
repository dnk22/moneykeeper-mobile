import type { MMKV } from 'react-native-mmkv';

import { normalizeStorageError, StorageError } from '../shared/storage.error';
import { getMMKVConfiguration } from './mmkv.config';

let storage: MMKV | undefined;
let initializationError: StorageError | undefined;

function getStorage() {
  if (initializationError) throw initializationError;
  if (storage) return storage;

  try {
    // Nitro can fail while evaluating the SDK, before createMMKV is called.
    const { createMMKV }: typeof import('react-native-mmkv') = require('react-native-mmkv');
    storage = createMMKV(getMMKVConfiguration());
    return storage;
  } catch (cause) {
    // Do not retry an unreadable file or fall back to another configuration.
    initializationError = normalizeStorageError(cause, 'INITIALIZATION_FAILED', 'initialize');
    throw initializationError;
  }
}

export function getItem(key: string): string | undefined {
  try {
    const instance = getStorage();
    const value = instance.getString(key);
    if (typeof value === 'string') return value;

    // The SDK can return undefined for a value it cannot decode as a string.
    // Only call contains on that path so an ordinary string read stays cheap.
    if (value === undefined && !instance.contains(key)) return undefined;
    throw new StorageError('INVALID_DATA', 'read');
  } catch (cause) {
    throw normalizeStorageError(cause, 'READ_FAILED', 'read');
  }
}

export function setItem(key: string, value: string): void {
  try {
    getStorage().set(key, value);
  } catch (cause) {
    throw normalizeStorageError(cause, 'WRITE_FAILED', 'write');
  }
}

export function removeItem(key: string): void {
  try {
    const instance = getStorage();
    if (!instance.remove(key) && instance.contains(key)) {
      throw new StorageError('REMOVE_FAILED', 'remove');
    }
  } catch (cause) {
    throw normalizeStorageError(cause, 'REMOVE_FAILED', 'remove');
  }
}

export function containsItem(key: string): boolean {
  try {
    return getStorage().contains(key);
  } catch (cause) {
    throw normalizeStorageError(cause, 'READ_FAILED', 'contains');
  }
}
