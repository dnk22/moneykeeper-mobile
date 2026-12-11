import type { PersistStorage } from 'zustand/middleware';
import { logger } from 'core/logger';
import { isPlainRecord } from 'core/utils/record';
import { getItem, removeItem, setItem } from '../mmkv/mmkv.client';
import { normalizeStorageError, StorageError } from '../shared/storage.error';

const VERSION = 1;
type Status = 'pending' | 'ready' | 'blocked';

export function createZustandStorage<T>(validateState?: (value: unknown) => boolean) {
  let status: Status = 'pending';
  let requiresVerifiedRecord = false;
  const listeners = new Set<() => void>();

  function setStatus(value: Status) {
    if (status === value) return;
    status = value;
    listeners.forEach((listener) => listener());
  }

  function block() {
    requiresVerifiedRecord = true;
    setStatus('blocked');
  }

  function assertReady() {
    if (status !== 'ready') throw new StorageError('INVALID_DATA', 'hydrate');
  }

  const storage: PersistStorage<T, void> = {
    getItem(name) {
      const raw = getItem(name);
      if (raw === undefined) {
        // Disappearance after a failed operation is not evidence that the prior
        // ownership record was valid. Require a verified record to unlock it.
        if (requiresVerifiedRecord) throw new StorageError('INVALID_DATA', 'hydrate');
        return null;
      }

      let value: unknown;
      try {
        value = JSON.parse(raw);
      } catch (cause) {
        throw normalizeStorageError(cause, 'INVALID_DATA', 'hydrate');
      }
      if (
        !isPlainRecord(value) ||
        value.version !== VERSION ||
        !isPlainRecord(value.state) ||
        (validateState && !validateState(value.state))
      ) {
        throw new StorageError('INVALID_DATA', 'hydrate');
      }

      // Persist's merge receives untrusted state. The consumer's allowlist
      // constructs the runtime state; the cast carries the storage envelope type.
      return { state: value.state as T, version: VERSION };
    },
    setItem(name, value) {
      assertReady();
      try {
        setItem(name, JSON.stringify(value));
      } catch (cause) {
        block();
        throw normalizeStorageError(cause, 'WRITE_FAILED', 'write');
      }
    },
    removeItem(name) {
      assertReady();
      try {
        removeItem(name);
      } catch (cause) {
        block();
        throw normalizeStorageError(cause, 'REMOVE_FAILED', 'remove');
      }
    },
  };

  return {
    storage,
    onRehydrateStorage() {
      setStatus('pending');
      return (state?: unknown, error?: unknown) => {
        if (state === undefined || error !== undefined) {
          block();
          logger.warn('storage.hydration.failed', error);
          return;
        }
        requiresVerifiedRecord = false;
        setStatus('ready');
      };
    },
    isReady: () => status === 'ready',
    isHydrating: () => status === 'pending',
    assertReady,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
