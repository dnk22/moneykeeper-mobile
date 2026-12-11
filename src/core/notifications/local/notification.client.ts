import { isPlainRecord } from '../../utils/record';
import { NotificationError, type NotificationOperation } from '../shared/notification.error';
import type {
  NotificationInput,
  NotificationTrigger,
  ScheduleNotificationInput,
  ScheduledNotification,
} from '../shared/notification.types';
import { getAndroidChannel } from './notification.channel';
import { runNotificationOperation } from './notification.operation';
import { requireNotificationPermission } from './notification.permission';
import { loadNotificationProvider } from './notification.provider';
import {
  ONCE_TIMESTAMP_KEY,
  projectTrigger,
  toProviderTrigger,
  validateTrigger,
} from './notification.trigger';

function isId(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

function requireId(value: unknown, operation: 'cancel' | 'dismiss'): string {
  if (isId(value)) return value;
  throw new NotificationError('INVALID_REQUEST', operation);
}

function validateContent(
  input: unknown,
  operation: Extract<NotificationOperation, 'display' | 'schedule'>,
) {
  if (!isPlainRecord(input)) throw new NotificationError('INVALID_REQUEST', operation);

  const { id, title, body, sound } = input;
  if (!isId(id) || typeof title !== 'string' || typeof body !== 'string') {
    throw new NotificationError('INVALID_REQUEST', operation);
  }
  if (sound !== undefined && typeof sound !== 'boolean') {
    throw new NotificationError('INVALID_REQUEST', operation);
  }
  return { id, title, body, sound: sound ?? false };
}

function requireProviderIdentifier(identifier: unknown): string {
  if (isId(identifier)) return identifier;
  throw new Error('Invalid notification identifier from the provider.');
}

export function displayNotification(input: NotificationInput): Promise<string> {
  return runNotificationOperation('display', 'DISPLAY_FAILED', async () => {
    const { id, ...content } = validateContent(input, 'display');
    await requireNotificationPermission('display');

    const notifications = loadNotificationProvider();
    const channelId = await getAndroidChannel(content.sound);
    return requireProviderIdentifier(
      await notifications.scheduleNotificationAsync({
        identifier: id,
        content,
        trigger: channelId === undefined ? null : { channelId },
      }),
    );
  });
}

export function scheduleNotification(input: ScheduleNotificationInput): Promise<string> {
  return runNotificationOperation('schedule', 'SCHEDULE_FAILED', async () => {
    const { id, ...content } = validateContent(input, 'schedule');
    const trigger = validateTrigger(input.trigger, 'schedule');
    await requireNotificationPermission('schedule');

    const notifications = loadNotificationProvider();
    const channelId = await getAndroidChannel(content.sound);
    return requireProviderIdentifier(
      await notifications.scheduleNotificationAsync({
        identifier: id,
        content:
          trigger.type === 'once'
            ? { ...content, data: { [ONCE_TIMESTAMP_KEY]: trigger.timestamp } }
            : content,
        trigger: toProviderTrigger(trigger, notifications.SchedulableTriggerInputTypes, channelId),
      }),
    );
  });
}

async function cancelValidatedIds(ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return;
  const notifications = loadNotificationProvider();
  // Stop on the first failure. Earlier IDs may already have been cancelled.
  for (const id of new Set(ids)) {
    await notifications.cancelScheduledNotificationAsync(id);
  }
}

export function cancelScheduledNotification(id: string): Promise<void> {
  return runNotificationOperation('cancel', 'CANCEL_FAILED', async () =>
    cancelValidatedIds([requireId(id, 'cancel')]),
  );
}

export function cancelScheduledNotifications(ids: readonly string[]): Promise<void> {
  return runNotificationOperation('cancel', 'CANCEL_FAILED', async () => {
    if (!Array.isArray(ids)) throw new NotificationError('INVALID_REQUEST', 'cancel');

    await cancelValidatedIds(Array.from(ids, (id: unknown) => requireId(id, 'cancel')));
  });
}

async function readScheduledNotifications() {
  const notifications = loadNotificationProvider();
  return notifications.getAllScheduledNotificationsAsync();
}

export function getScheduledNotifications(): Promise<readonly ScheduledNotification[]> {
  return runNotificationOperation('query', 'QUERY_FAILED', async () => {
    const requests = await readScheduledNotifications();
    return requests.map(({ identifier, content, trigger }) => ({
      id: requireProviderIdentifier(identifier),
      title: typeof content?.title === 'string' ? content.title : null,
      body: typeof content?.body === 'string' ? content.body : null,
      trigger: projectTrigger(trigger, content?.data),
    }));
  });
}

export function getScheduledNotificationIds(): Promise<readonly string[]> {
  return runNotificationOperation('query', 'QUERY_FAILED', async () => {
    const requests = await readScheduledNotifications();
    return requests.map(({ identifier }) => requireProviderIdentifier(identifier));
  });
}

export function getNextTriggerDate(trigger: NotificationTrigger): Promise<number | null> {
  return runNotificationOperation('nextTriggerDate', 'QUERY_FAILED', async () => {
    const validated = validateTrigger(trigger, 'nextTriggerDate');
    const notifications = loadNotificationProvider();
    const timestamp = await notifications.getNextTriggerDateAsync(
      toProviderTrigger(validated, notifications.SchedulableTriggerInputTypes),
    );
    if (
      timestamp !== null &&
      (typeof timestamp !== 'number' ||
        !Number.isFinite(new Date(timestamp).getTime()) ||
        timestamp <= 0)
    ) {
      throw new Error('Invalid next trigger date from the provider.');
    }
    return timestamp;
  });
}

export function dismissNotification(id: string): Promise<void> {
  return runNotificationOperation('dismiss', 'DISMISS_FAILED', async () => {
    const validated = requireId(id, 'dismiss');
    const notifications = loadNotificationProvider();
    await notifications.dismissNotificationAsync(validated);
  });
}
