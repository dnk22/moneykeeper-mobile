import { inspectError } from '../errors';

const LOG_EVENTS = [
  'account.delete.failed',
  'auth.session.failed',
  'contact.settings.openFailed',
  'notification.operation.failed',
  'storage.hydration.failed',
  'storage.legacyPreference.removeFailed',
] as const;

const AUTH_SESSION_STAGES = [
  'profile',
  'database',
  'categoryMapping',
  'initializeData',
  'session',
  'appSettings',
  'banks',
  'transactionCategories',
  'financialData',
] as const;

export type AuthSessionLogStage = (typeof AUTH_SESSION_STAGES)[number];

type LogEvent = (typeof LOG_EVENTS)[number];
type LogLevel = 'debug' | 'info' | 'warn' | 'error';
type AuthSessionLogContext = { stage: AuthSessionLogStage };
type LogArguments =
  | [event: 'auth.session.failed', error?: unknown, context?: AuthSessionLogContext]
  | [event: Exclude<LogEvent, 'auth.session.failed'>, error?: unknown];
type LogMethod = (...args: LogArguments) => void;

function readAuthSessionStage(context: unknown): AuthSessionLogStage | undefined {
  try {
    if (typeof context !== 'object' || context === null || Array.isArray(context)) return undefined;
    const prototype = Object.getPrototypeOf(context);
    if (prototype !== Object.prototype && prototype !== null) return undefined;

    // Read only the fixed own data field; a getter or a failed proxy trap is not metadata.
    const descriptor = Object.getOwnPropertyDescriptor(context, 'stage');
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) return undefined;
    return AUTH_SESSION_STAGES.find((stage) => stage === descriptor.value);
  } catch {
    return undefined;
  }
}

function projectError(error: unknown) {
  const { source, category, code, operation, service, method, status } = inspectError(error);
  return {
    source,
    category,
    ...(code === undefined ? {} : { code }),
    ...(operation === undefined ? {} : { operation }),
    ...(service === undefined ? {} : { service }),
    ...(method === undefined ? {} : { method }),
    ...(status === undefined ? {} : { status }),
  };
}

function emit(level: LogLevel, untrustedEvent: unknown, error: unknown, context: unknown): void {
  try {
    if (typeof __DEV__ === 'undefined' || __DEV__ !== true) return;

    // React Native wraps warn/error with LogBox/exception handling. Keep severity explicit
    // on a neutral console channel rather than generating an overlay or synthetic error.
    const event = LOG_EVENTS.find((candidate) => candidate === untrustedEvent);
    if (event === undefined) {
      console.info(level, 'logger.unknown-event', {});
      return;
    }

    const stage = event === 'auth.session.failed' ? readAuthSessionStage(context) : undefined;
    const metadata = error === undefined ? {} : projectError(error);
    console.info(level, event, stage === undefined ? metadata : { ...metadata, stage });
  } catch {
    // Diagnostics cannot change the outcome of the caller, even if the sink fails.
  }
}

function forLevel(level: LogLevel): LogMethod {
  return (event: LogEvent, error?: unknown, context?: AuthSessionLogContext) =>
    emit(level, event, error, context);
}

export const logger = Object.freeze({
  debug: forLevel('debug'),
  info: forLevel('info'),
  warn: forLevel('warn'),
  error: forLevel('error'),
});
