import type { SchedulableNotificationTriggerInput } from 'expo-notifications';
import { Platform } from 'react-native';
import { isPlainRecord } from '../../utils/record';
import { NotificationError, type NotificationOperation } from '../shared/notification.error';
import type { NotificationTrigger, ScheduledNotification } from '../shared/notification.types';

type TriggerTypes = typeof import('expo-notifications').SchedulableTriggerInputTypes;

export const ONCE_TIMESTAMP_KEY = 'moneykeeperOnceTimestamp';

function isIntegerInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function isTimestamp(value: unknown): value is number {
  return isIntegerInRange(value, 1, 8_640_000_000_000_000);
}

function readRecurringTrigger(
  input: Record<string, unknown>,
  type: 'daily' | 'weekly',
): NotificationTrigger | undefined {
  const { hour, minute, weekday } = input;
  if (!isIntegerInRange(hour, 0, 23) || !isIntegerInRange(minute, 0, 59)) return undefined;
  if (type === 'daily') return { type, hour, minute };
  if (isIntegerInRange(weekday, 1, 7)) return { type, hour, minute, weekday };
  return undefined;
}

export function validateTrigger(
  input: unknown,
  operation: Extract<NotificationOperation, 'schedule' | 'nextTriggerDate'>,
): NotificationTrigger {
  if (isPlainRecord(input)) {
    if (input.type === 'once' && isTimestamp(input.timestamp) && input.timestamp > Date.now()) {
      return { type: 'once', timestamp: input.timestamp };
    }
    if (input.type === 'daily' || input.type === 'weekly') {
      const trigger = readRecurringTrigger(input, input.type);
      if (trigger) return trigger;
    }
  }
  throw new NotificationError('INVALID_TRIGGER', operation);
}

export function toProviderTrigger(
  trigger: NotificationTrigger,
  types: TriggerTypes,
  channelId?: string,
): SchedulableNotificationTriggerInput {
  const platformOptions =
    Platform.OS === 'android' ? { channelId, delivery: 'bestEffort' as const } : {};
  switch (trigger.type) {
    case 'once':
      // iOS converts to whole seconds by truncation. Round up to avoid firing before the request.
      return {
        ...platformOptions,
        type: types.DATE,
        date:
          Platform.OS === 'ios' ? Math.ceil(trigger.timestamp / 1000) * 1000 : trigger.timestamp,
      };
    case 'daily':
      return { ...platformOptions, type: types.DAILY, hour: trigger.hour, minute: trigger.minute };
    case 'weekly':
      return {
        ...platformOptions,
        type: types.WEEKLY,
        weekday: trigger.weekday,
        hour: trigger.hour,
        minute: trigger.minute,
      };
  }
}

function readCalendarTrigger(components: unknown): NotificationTrigger | undefined {
  if (!isPlainRecord(components)) return undefined;
  const { hour, minute, weekday, isLeapMonth, isRepeatedDay, calendar, timeZone, ...other } =
    components;
  if (
    calendar != null ||
    timeZone != null ||
    isLeapMonth ||
    isRepeatedDay ||
    Object.keys(other).length
  ) {
    return undefined;
  }

  return readRecurringTrigger({ hour, minute, weekday }, weekday == null ? 'daily' : 'weekly');
}

export function projectTrigger(trigger: unknown, data: unknown): ScheduledNotification['trigger'] {
  if (isPlainRecord(trigger)) {
    switch (trigger.type) {
      case 'date':
        if (isTimestamp(trigger.value)) return { type: 'once', timestamp: trigger.value };
        break;
      case 'daily':
      case 'weekly':
        return readRecurringTrigger(trigger, trigger.type) ?? { type: 'unknown' };
      case 'calendar':
        if (trigger.repeats === true) {
          return readCalendarTrigger(trigger.dateComponents) ?? { type: 'unknown' };
        }
        break;
      case 'timeInterval': {
        // iOS serializes a once request as an interval without an absolute timestamp.
        const timestamp = isPlainRecord(data) ? data[ONCE_TIMESTAMP_KEY] : undefined;
        if (trigger.repeats === false && isTimestamp(timestamp)) return { type: 'once', timestamp };
        break;
      }
    }
  }

  return { type: 'unknown' };
}
