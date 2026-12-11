const messages = {
  INVALID_REQUEST: 'The notification request is invalid.',
  INVALID_TRIGGER: 'The notification trigger is invalid.',
  PERMISSION_DENIED: 'Notification delivery is not authorized.',
  PERMISSION_CHECK_FAILED: 'Notification permissions could not be read.',
  PERMISSION_REQUEST_FAILED: 'Notification permissions could not be requested.',
  DISPLAY_FAILED: 'The notification could not be displayed.',
  SCHEDULE_FAILED: 'The notification could not be scheduled.',
  CANCEL_FAILED: 'The scheduled notification could not be cancelled.',
  DISMISS_FAILED: 'The presented notification could not be dismissed.',
  QUERY_FAILED: 'Notification information could not be read.',
  HANDLER_INITIALIZATION_FAILED: 'The notification handler could not be registered.',
} as const;

export type NotificationErrorCode = keyof typeof messages;

export type NotificationOperation =
  | 'display'
  | 'schedule'
  | 'cancel'
  | 'dismiss'
  | 'query'
  | 'nextTriggerDate'
  | 'checkPermission'
  | 'requestPermission'
  | 'initializeHandler';

export class NotificationError extends Error {
  constructor(
    readonly code: NotificationErrorCode,
    readonly operation: NotificationOperation,
    cause?: unknown,
  ) {
    super(messages[code], { cause });
    this.name = 'NotificationError';
  }
}
