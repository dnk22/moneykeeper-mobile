export type StorageErrorCode =
  | 'INITIALIZATION_FAILED'
  | 'READ_FAILED'
  | 'WRITE_FAILED'
  | 'REMOVE_FAILED'
  | 'SECURE_STORAGE_UNAVAILABLE'
  | 'INVALID_DATA';

export type StorageOperation = 'initialize' | 'read' | 'write' | 'remove' | 'contains' | 'hydrate';

const messages: Record<StorageErrorCode, string> = {
  INITIALIZATION_FAILED: 'Local storage could not be opened.',
  READ_FAILED: 'Stored data could not be read.',
  WRITE_FAILED: 'Stored data could not be written.',
  REMOVE_FAILED: 'Stored data could not be removed.',
  SECURE_STORAGE_UNAVAILABLE: 'Secure storage could not be accessed.',
  INVALID_DATA: 'Stored data could not be validated.',
};

export class StorageError extends Error {
  constructor(
    readonly code: StorageErrorCode,
    readonly operation: StorageOperation,
    cause?: unknown,
  ) {
    super(messages[code], { cause });
    this.name = 'StorageError';
  }
}

export const normalizeStorageError = (
  cause: unknown,
  code: StorageErrorCode,
  operation: StorageOperation,
): StorageError =>
  cause instanceof StorageError ? cause : new StorageError(code, operation, cause);
