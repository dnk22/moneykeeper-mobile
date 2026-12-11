import { DatabaseError, type DatabaseErrorCode } from '../database/shared/database.error';
import { FirebaseError } from '../firebase/shared/firebase.error';
import { HttpError, type HttpErrorCode } from '../http/shared/http.error';
import type { HttpMethod } from '../http/shared/http.types';
import {
  NotificationError,
  type NotificationErrorCode,
  type NotificationOperation,
} from '../notifications/shared/notification.error';
import {
  PermissionError,
  type PermissionErrorCode,
  type PermissionOperation,
} from '../permissions/shared/permission.error';
import { StorageError, type StorageErrorCode } from '../storage/shared/storage.error';

type ErrorCategory =
  | 'authentication'
  | 'permission'
  | 'network'
  | 'timeout'
  | 'cancelled'
  | 'validation'
  | 'not-found'
  | 'unavailable'
  | 'data-integrity'
  | 'uncertain-outcome'
  | 'unknown';

// Use exact app-owned codes and verified RNFirebase/legacy aliases. Do not normalize open strings.
const FIREBASE_CATEGORIES = {
  'auth/email-already-in-use': 'validation',
  'auth/invalid-credential': 'authentication',
  'auth/invalid-email': 'validation',
  'auth/keychain-error': 'authentication',
  'auth/network-request-failed': 'network',
  'auth/no-user': 'authentication',
  'auth/operation-not-allowed': 'permission',
  'auth/session-changed': 'authentication',
  'auth/too-many-requests': 'unavailable',
  'auth/user-disabled': 'permission',
  'auth/user-not-found': 'not-found',
  'auth/weak-password': 'validation',
  'auth/wrong-password': 'authentication',
  'database/disconnected': 'network',
  'database/invalid-path': 'validation',
  'database/network-error': 'network',
  'database/permission-denied': 'permission',
  'database/unavailable': 'unavailable',
  'database/write-cancelled': 'cancelled',
  'invalid-email': 'validation',
  'permission-denied': 'permission',
  permission_denied: 'permission',
  PERMISSION_DENIED: 'permission',
  'profile/invalid-onboarding': 'data-integrity',
  'profile/not-found': 'not-found',
  'session/busy': 'unavailable',
  'session/not-ready': 'unavailable',
  'session/read-timeout': 'timeout',
  'too-many-requests': 'unavailable',
  'user-not-found': 'not-found',
  'wrong-password': 'authentication',
} as const satisfies Record<string, ErrorCategory>;

const DATABASE_CATEGORIES = {
  NOT_READY: 'unavailable',
  OPEN_FAILED: 'unavailable',
  MIGRATION_FAILED: 'unavailable',
  QUERY_FAILED: 'unknown',
  TRANSACTION_FAILED: 'unknown',
  TRANSACTION_UNCERTAIN: 'uncertain-outcome',
  CLOSE_FAILED: 'unknown',
  SCOPE_EXPIRED: 'unavailable',
  INVALID_SCOPE: 'validation',
} as const satisfies Record<DatabaseErrorCode, ErrorCategory>;

const STORAGE_CATEGORIES = {
  INITIALIZATION_FAILED: 'unavailable',
  READ_FAILED: 'unknown',
  WRITE_FAILED: 'unknown',
  REMOVE_FAILED: 'unknown',
  SECURE_STORAGE_UNAVAILABLE: 'unavailable',
  INVALID_DATA: 'data-integrity',
} as const satisfies Record<StorageErrorCode, ErrorCategory>;

const HTTP_CATEGORIES = {
  INVALID_CONFIG: 'validation',
  INVALID_REQUEST: 'validation',
  NETWORK: 'network',
  TIMEOUT: 'timeout',
  CANCELLED: 'cancelled',
  HTTP_STATUS: 'unknown',
  INVALID_RESPONSE: 'data-integrity',
} as const satisfies Record<HttpErrorCode, ErrorCategory>;

const PERMISSION_CATEGORIES = {
  INVALID_PERMISSION: 'validation',
  INVALID_RESPONSE: 'data-integrity',
  CHECK_FAILED: 'unknown',
  REQUEST_FAILED: 'unknown',
  SETTINGS_OPEN_FAILED: 'unknown',
} as const satisfies Record<PermissionErrorCode, ErrorCategory>;

const PERMISSION_OPERATIONS = [
  'check',
  'request',
  'openSettings',
] as const satisfies readonly PermissionOperation[];

const NOTIFICATION_CATEGORIES = {
  INVALID_REQUEST: 'validation',
  INVALID_TRIGGER: 'validation',
  PERMISSION_DENIED: 'permission',
  PERMISSION_CHECK_FAILED: 'unknown',
  PERMISSION_REQUEST_FAILED: 'unknown',
  DISPLAY_FAILED: 'unknown',
  SCHEDULE_FAILED: 'unknown',
  CANCEL_FAILED: 'unknown',
  DISMISS_FAILED: 'unknown',
  QUERY_FAILED: 'unknown',
  HANDLER_INITIALIZATION_FAILED: 'unknown',
} as const satisfies Record<NotificationErrorCode, ErrorCategory>;

const NOTIFICATION_OPERATIONS = [
  'display',
  'schedule',
  'cancel',
  'dismiss',
  'query',
  'nextTriggerDate',
  'checkPermission',
  'requestPermission',
  'initializeHandler',
] as const satisfies readonly NotificationOperation[];

const FIREBASE_OPERATIONS = {
  app: ['getDefaultApp'],
  auth: [
    'observe',
    'signIn',
    'createUser',
    'signUp',
    'signOut',
    'sendPasswordResetEmail',
    'resetPassword',
    'updateProfile',
  ],
  database: [
    'readDefault',
    'readUser',
    'setUser',
    'updateUser',
    'removeUser',
    'removeUserLocations',
    'subscribe',
  ],
} as const;

const DATABASE_OPERATIONS = ['open', 'migrate', 'query', 'transaction', 'clear', 'close'] as const;
const STORAGE_OPERATIONS = [
  'initialize',
  'read',
  'write',
  'remove',
  'contains',
  'hydrate',
] as const;
const HTTP_METHODS = [
  'GET',
  'HEAD',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
] as const satisfies readonly HttpMethod[];

type FirebaseService = keyof typeof FIREBASE_OPERATIONS;
type FirebaseOperation = (typeof FIREBASE_OPERATIONS)[FirebaseService][number];

export type SafeErrorDetails = Readonly<{
  source: 'firebase' | 'database' | 'storage' | 'http' | 'notification' | 'permission' | 'unknown';
  category: ErrorCategory;
  code?:
    | keyof typeof FIREBASE_CATEGORIES
    | DatabaseErrorCode
    | StorageErrorCode
    | HttpErrorCode
    | NotificationErrorCode
    | PermissionErrorCode;
  operation?:
    | FirebaseOperation
    | NotificationOperation
    | PermissionOperation
    | (typeof DATABASE_OPERATIONS)[number]
    | (typeof STORAGE_OPERATIONS)[number];
  service?: FirebaseService;
  method?: HttpMethod;
  status?: number;
}>;

const UNKNOWN_DETAILS: SafeErrorDetails = Object.freeze({ source: 'unknown', category: 'unknown' });
const ACCESSOR = Symbol('accessor');

function readOwnData(error: object, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(error, key);
  if (!descriptor) return undefined;
  return Object.prototype.hasOwnProperty.call(descriptor, 'value') ? descriptor.value : ACCESSOR;
}

function hasOwnKey<T extends object>(record: T, key: unknown): key is keyof T {
  return typeof key === 'string' && Object.prototype.hasOwnProperty.call(record, key);
}

function hasValue<T extends string>(allowed: readonly T[], value: unknown): value is T {
  return allowed.some((item) => item === value);
}

function inspectFirebaseError(error: object, code: string): SafeErrorDetails {
  const service = readOwnData(error, 'service');
  const operation = readOwnData(error, 'operation');
  if (service === ACCESSOR || operation === ACCESSOR) return UNKNOWN_DETAILS;

  const details = hasOwnKey(FIREBASE_CATEGORIES, code)
    ? { code, category: FIREBASE_CATEGORIES[code] }
    : { category: 'unknown' as const };

  if (!hasOwnKey(FIREBASE_OPERATIONS, service)) return { source: 'firebase', ...details };
  if (!hasValue(FIREBASE_OPERATIONS[service], operation))
    return { source: 'firebase', ...details, service };
  return { source: 'firebase', ...details, service, operation };
}

function classifyHttpStatus(status?: number): ErrorCategory {
  switch (status) {
    case 403:
      return 'permission';
    case 404:
      return 'not-found';
    case 503:
      return 'unavailable';
    default:
      return 'unknown'; // In particular, 401 says nothing about the app's authentication state.
  }
}

function inspectHttpError(error: object, code: HttpErrorCode): SafeErrorDetails {
  const method = readOwnData(error, 'method');
  const candidateStatus = readOwnData(error, 'status');
  if (method === ACCESSOR || candidateStatus === ACCESSOR) return UNKNOWN_DETAILS;

  const status =
    (code === 'HTTP_STATUS' || code === 'INVALID_RESPONSE') &&
    typeof candidateStatus === 'number' &&
    Number.isInteger(candidateStatus) &&
    candidateStatus >= 100 &&
    candidateStatus <= 599
      ? candidateStatus
      : undefined;

  return {
    source: 'http',
    category: code === 'HTTP_STATUS' ? classifyHttpStatus(status) : HTTP_CATEGORIES[code],
    code,
    ...(hasValue(HTTP_METHODS, method) && { method }),
    ...(status !== undefined && { status }),
  };
}

/** Project technical diagnostics only. Never read message, stack, or cause. */
export function inspectError(error: unknown): SafeErrorDetails {
  if (typeof error !== 'object' || error === null) return UNKNOWN_DETAILS;

  try {
    // Where available the intrinsic rejects fabricated instances and proxies without inspecting them.
    // Older engines use the exact scoped prototype and own data descriptors, not shape alone.
    if ('isError' in Error && typeof Error.isError === 'function' && !Error.isError(error)) {
      return UNKNOWN_DETAILS;
    }

    const prototype: unknown = Object.getPrototypeOf(error);
    switch (prototype) {
      case FirebaseError.prototype: {
        const code = readOwnData(error, 'code');
        return typeof code === 'string' ? inspectFirebaseError(error, code) : UNKNOWN_DETAILS;
      }
      case DatabaseError.prototype: {
        const code = readOwnData(error, 'code');
        const operation = readOwnData(error, 'operation');
        return hasOwnKey(DATABASE_CATEGORIES, code) && hasValue(DATABASE_OPERATIONS, operation)
          ? { source: 'database', category: DATABASE_CATEGORIES[code], code, operation }
          : UNKNOWN_DETAILS;
      }
      case StorageError.prototype: {
        const code = readOwnData(error, 'code');
        const operation = readOwnData(error, 'operation');
        return hasOwnKey(STORAGE_CATEGORIES, code) && hasValue(STORAGE_OPERATIONS, operation)
          ? { source: 'storage', category: STORAGE_CATEGORIES[code], code, operation }
          : UNKNOWN_DETAILS;
      }
      case HttpError.prototype: {
        const code = readOwnData(error, 'code');
        return hasOwnKey(HTTP_CATEGORIES, code) ? inspectHttpError(error, code) : UNKNOWN_DETAILS;
      }
      case PermissionError.prototype: {
        const code = readOwnData(error, 'code');
        const operation = readOwnData(error, 'operation');
        return hasOwnKey(PERMISSION_CATEGORIES, code) && hasValue(PERMISSION_OPERATIONS, operation)
          ? { source: 'permission', category: PERMISSION_CATEGORIES[code], code, operation }
          : UNKNOWN_DETAILS;
      }
      case NotificationError.prototype: {
        const code = readOwnData(error, 'code');
        const operation = readOwnData(error, 'operation');
        return hasOwnKey(NOTIFICATION_CATEGORIES, code) && hasValue(NOTIFICATION_OPERATIONS, operation)
          ? { source: 'notification', category: NOTIFICATION_CATEGORIES[code], code, operation }
          : UNKNOWN_DETAILS;
      }
      default:
        return UNKNOWN_DETAILS;
    }
  } catch {
    // Proxy traps may throw on reflection in hosts without native error branding.
    return UNKNOWN_DETAILS;
  }
}
