export {
  cancelScheduledNotification,
  cancelScheduledNotifications,
  dismissNotification,
  displayNotification,
  getNextTriggerDate,
  getScheduledNotificationIds,
  getScheduledNotifications,
  scheduleNotification,
} from './local/notification.client';
export { initializeNotificationHandler } from './local/notification.handler';
export {
  getNotificationPermissions,
  requestNotificationPermissions,
} from './local/notification.permission';
export { NotificationError } from './shared/notification.error';
export type { NotificationErrorCode, NotificationOperation } from './shared/notification.error';
export type {
  NotificationInput,
  NotificationPermission,
  NotificationPermissionStatus,
  NotificationTrigger,
  ScheduledNotification,
  ScheduleNotificationInput,
} from './shared/notification.types';
