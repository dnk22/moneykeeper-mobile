import { logger } from '../../logger';
import {
  NotificationError,
  type NotificationErrorCode,
  type NotificationOperation,
} from '../shared/notification.error';

export async function runNotificationOperation<T>(
  operation: NotificationOperation,
  failure: NotificationErrorCode,
  work: () => Promise<T>,
): Promise<T> {
  try {
    return await work();
  } catch (cause) {
    const error =
      cause instanceof NotificationError ? cause : new NotificationError(failure, operation, cause);
    logger.warn('notification.operation.failed', error);
    throw error;
  }
}
