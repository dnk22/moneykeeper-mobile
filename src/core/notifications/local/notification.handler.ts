import { logger } from '../../logger';
import { NotificationError } from '../shared/notification.error';
import { runNotificationOperation } from './notification.operation';
import { loadNotificationProvider } from './notification.provider';

let initialized = false;

export function initializeNotificationHandler(): Promise<void> {
  return runNotificationOperation(
    'initializeHandler',
    'HANDLER_INITIALIZATION_FAILED',
    async () => {
      const notifications = loadNotificationProvider();
      if (initialized) return;

      notifications.setNotificationHandler({
        async handleNotification({ request }) {
          return {
            shouldShowBanner: true,
            shouldShowList: true,
            shouldPlaySound: request.content.sound === 'default',
            shouldSetBadge: false,
          };
        },
        handleError() {
          logger.warn(
            'notification.operation.failed',
            new NotificationError('DISPLAY_FAILED', 'display'),
          );
        },
      });
      initialized = true;
    },
  );
}
