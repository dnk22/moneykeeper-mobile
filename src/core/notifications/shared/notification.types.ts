export type NotificationInput = Readonly<{
  /** A stable opaque identifier provided by the caller. */
  id: string;
  title: string;
  body: string;
  /** Defaults to false. Android channel preferences and OS settings control delivery. */
  sound?: boolean;
}>;

export type NotificationTrigger =
  | Readonly<{ type: 'once'; timestamp: number }>
  | Readonly<{ type: 'daily'; hour: number; minute: number }>
  /** Local wall-clock schedule. Weekdays use 1 = Sunday through 7 = Saturday. */
  | Readonly<{ type: 'weekly'; weekday: number; hour: number; minute: number }>;

export type ScheduleNotificationInput = NotificationInput &
  Readonly<{ trigger: NotificationTrigger }>;

export type ScheduledNotification = Readonly<{
  id: string;
  title: string | null;
  body: string | null;
  trigger: NotificationTrigger | Readonly<{ type: 'unknown' }>;
}>;

export type NotificationPermissionStatus =
  | 'undetermined'
  | 'granted'
  | 'denied'
  | 'provisional'
  | 'ephemeral'
  | 'unavailable';

export type NotificationPermission = Readonly<{
  status: NotificationPermissionStatus;
  canAskAgain: boolean;
  allowsAlert: boolean | null;
  allowsSound: boolean | null;
}>;
