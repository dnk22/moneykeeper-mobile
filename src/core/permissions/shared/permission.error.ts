export type PermissionErrorCode =
  | 'INVALID_PERMISSION'
  | 'INVALID_RESPONSE'
  | 'CHECK_FAILED'
  | 'REQUEST_FAILED'
  | 'SETTINGS_OPEN_FAILED';

export type PermissionOperation = 'check' | 'request' | 'openSettings';

const messages: Record<PermissionErrorCode, string> = {
  INVALID_PERMISSION: 'The permission capability is invalid.',
  INVALID_RESPONSE: 'The permission status could not be validated.',
  CHECK_FAILED: 'The permission could not be checked.',
  REQUEST_FAILED: 'The permission could not be requested.',
  SETTINGS_OPEN_FAILED: 'Application settings could not be opened.',
};

export class PermissionError extends Error {
  constructor(
    readonly code: PermissionErrorCode,
    readonly operation: PermissionOperation,
    cause?: unknown,
  ) {
    super(messages[code], { cause });
    this.name = 'PermissionError';
  }
}
