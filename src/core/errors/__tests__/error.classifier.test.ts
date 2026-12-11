import { DatabaseError, type DatabaseErrorCode } from '../../database/shared/database.error';
import { FirebaseError } from '../../firebase/shared/firebase.error';
import { HttpError, type HttpErrorCode } from '../../http/shared/http.error';
import { NotificationError } from '../../notifications/shared/notification.error';
import { PermissionError } from '../../permissions/shared/permission.error';
import { StorageError, type StorageErrorCode } from '../../storage/shared/storage.error';
import { inspectError } from '../index';

jest.mock('@react-native-firebase/app', () => {
  throw new Error('The classifier must not import Firebase App');
});
jest.mock('@react-native-firebase/auth', () => {
  throw new Error('The classifier must not import Firebase Auth');
});
jest.mock('@react-native-firebase/database', () => {
  throw new Error('The classifier must not import Firebase Database');
});
jest.mock('@op-engineering/op-sqlite', () => {
  throw new Error('The classifier must not import the SQLite driver');
});
jest.mock('react-native-mmkv', () => {
  throw new Error('The classifier must not import MMKV');
});
jest.mock('react-native-keychain', () => {
  throw new Error('The classifier must not import Keychain');
});
jest.mock('expo-notifications', () => {
  throw new Error('The classifier must not import Expo Notifications');
});

jest.mock('react-native-permissions', () => {
  throw new Error('The classifier must not import the native permission SDK');
});

const UNKNOWN = { source: 'unknown', category: 'unknown' };
const PRIVATE_MESSAGE = 'synthetic-private@example.test';

describe('scoped error classification', () => {
  it.each([
    ['INVALID_PERMISSION', 'check', 'validation'],
    ['INVALID_RESPONSE', 'request', 'data-integrity'],
    ['CHECK_FAILED', 'check', 'unknown'],
    ['REQUEST_FAILED', 'request', 'unknown'],
    ['SETTINGS_OPEN_FAILED', 'openSettings', 'unknown'],
  ] as const)('projects only permission diagnostics for %s', (code, operation, category) => {
    const error = new PermissionError(code, operation, new Error(PRIVATE_MESSAGE));
    expect(inspectError(error)).toStrictEqual({ source: 'permission', code, operation, category });
  });

  it.each(['code', 'operation'] as const)('rejects unrecognized permission %s', (field) => {
    const error = new PermissionError('CHECK_FAILED', 'check');
    Object.defineProperty(error, field, { value: PRIVATE_MESSAGE });
    expect(inspectError(error)).toStrictEqual(UNKNOWN);
  });

  it('never evaluates permission error accessors or raw cause', () => {
    const getter = jest.fn(() => PRIVATE_MESSAGE);
    const error = new PermissionError('CHECK_FAILED', 'check');
    Object.defineProperty(error, 'operation', { get: getter });
    Object.defineProperty(error, 'cause', { get: getter });
    expect(inspectError(error)).toStrictEqual(UNKNOWN);
    expect(getter).not.toHaveBeenCalled();
  });

  it('keeps permission and notification errors distinct', () => {
    expect(inspectError(new PermissionError('INVALID_RESPONSE', 'request')).source).toBe('permission');
    expect(inspectError(new NotificationError('PERMISSION_REQUEST_FAILED', 'requestPermission')).source)
      .toBe('notification');
  });

  it.each([
    ['INVALID_TRIGGER', 'schedule', 'validation'],
    ['PERMISSION_DENIED', 'display', 'permission'],
    ['CANCEL_FAILED', 'cancel', 'unknown'],
  ] as const)('projects only notification diagnostics for %s', (code, operation, category) => {
    const error = new NotificationError(code, operation, new Error(PRIVATE_MESSAGE));
    expect(inspectError(error)).toEqual({ source: 'notification', code, operation, category });
  });

  it('rejects unknown notification metadata and never invokes accessors', () => {
    const getter = jest.fn(() => PRIVATE_MESSAGE);
    const error = new NotificationError('QUERY_FAILED', 'query');
    Object.defineProperty(error, 'operation', { get: getter });
    expect(inspectError(error)).toEqual(UNKNOWN);
    expect(getter).not.toHaveBeenCalled();
    const malformed = new NotificationError('QUERY_FAILED', 'query');
    Object.defineProperty(malformed, 'code', { value: PRIVATE_MESSAGE });
    expect(inspectError(malformed)).toEqual(UNKNOWN);
  });

  const firebaseCases = [
    ['auth/email-already-in-use', 'validation'],
    ['auth/invalid-credential', 'authentication'],
    ['auth/invalid-email', 'validation'],
    ['auth/keychain-error', 'authentication'],
    ['auth/network-request-failed', 'network'],
    ['auth/no-user', 'authentication'],
    ['auth/operation-not-allowed', 'permission'],
    ['auth/session-changed', 'authentication'],
    ['auth/too-many-requests', 'unavailable'],
    ['auth/user-disabled', 'permission'],
    ['auth/user-not-found', 'not-found'],
    ['auth/weak-password', 'validation'],
    ['auth/wrong-password', 'authentication'],
    ['database/disconnected', 'network'],
    ['database/invalid-path', 'validation'],
    ['database/network-error', 'network'],
    ['database/permission-denied', 'permission'],
    ['database/unavailable', 'unavailable'],
    ['database/write-cancelled', 'cancelled'],
    ['invalid-email', 'validation'],
    ['permission-denied', 'permission'],
    ['permission_denied', 'permission'],
    ['PERMISSION_DENIED', 'permission'],
    ['profile/invalid-onboarding', 'data-integrity'],
    ['profile/not-found', 'not-found'],
    ['session/busy', 'unavailable'],
    ['session/not-ready', 'unavailable'],
    ['session/read-timeout', 'timeout'],
    ['too-many-requests', 'unavailable'],
    ['user-not-found', 'not-found'],
    ['wrong-password', 'authentication'],
  ] as const;

  test.each(firebaseCases)('Firebase %s maps to %s', (code, category) => {
    expect(inspectError(new FirebaseError(code, PRIVATE_MESSAGE))).toStrictEqual({
      source: 'firebase',
      category,
      code,
    });
  });

  const databaseCases = [
    ['NOT_READY', 'query', 'unavailable'],
    ['OPEN_FAILED', 'open', 'unavailable'],
    ['MIGRATION_FAILED', 'migrate', 'unavailable'],
    ['QUERY_FAILED', 'query', 'unknown'],
    ['TRANSACTION_FAILED', 'transaction', 'unknown'],
    ['TRANSACTION_UNCERTAIN', 'transaction', 'uncertain-outcome'],
    ['CLOSE_FAILED', 'close', 'unknown'],
    ['SCOPE_EXPIRED', 'query', 'unavailable'],
    ['INVALID_SCOPE', 'clear', 'validation'],
  ] as const;

  test.each(databaseCases)('Database %s projects %s and %s', (code, operation, category) => {
    expect(inspectError(new DatabaseError(code, operation))).toStrictEqual({
      source: 'database',
      category,
      code,
      operation,
    });
  });

  const storageCases = [
    ['INITIALIZATION_FAILED', 'initialize', 'unavailable'],
    ['READ_FAILED', 'read', 'unknown'],
    ['WRITE_FAILED', 'write', 'unknown'],
    ['REMOVE_FAILED', 'remove', 'unknown'],
    ['SECURE_STORAGE_UNAVAILABLE', 'contains', 'unavailable'],
    ['INVALID_DATA', 'hydrate', 'data-integrity'],
  ] as const;

  test.each(storageCases)('Storage %s projects %s and %s', (code, operation, category) => {
    expect(inspectError(new StorageError(code, operation))).toStrictEqual({
      source: 'storage',
      category,
      code,
      operation,
    });
  });

  const httpCases = [
    ['INVALID_CONFIG', 'validation'],
    ['INVALID_REQUEST', 'validation'],
    ['NETWORK', 'network'],
    ['TIMEOUT', 'timeout'],
    ['CANCELLED', 'cancelled'],
    ['HTTP_STATUS', 'unknown'],
    ['INVALID_RESPONSE', 'data-integrity'],
  ] as const;

  test.each(httpCases)('HTTP %s maps to %s', (code, category) => {
    expect(inspectError(new HttpError(code))).toStrictEqual({ source: 'http', category, code });
  });

  test.each([
    [401, 'unknown'],
    [403, 'permission'],
    [404, 'not-found'],
    [503, 'unavailable'],
    [100, 'unknown'],
    [599, 'unknown'],
  ])('HTTP status %i is diagnostic only', (status, category) => {
    expect(inspectError(new HttpError('HTTP_STATUS', { method: 'POST', status }))).toStrictEqual({
      source: 'http',
      code: 'HTTP_STATUS',
      category,
      method: 'POST',
      status,
    });
  });

  test('an undecodable response has its own category even when status is present', () => {
    expect(
      inspectError(new HttpError('INVALID_RESPONSE', { method: 'GET', status: 200 })),
    ).toStrictEqual({
      source: 'http',
      code: 'INVALID_RESPONSE',
      category: 'data-integrity',
      method: 'GET',
      status: 200,
    });
  });

  test.each([
    ['app', 'getDefaultApp'],
    ['auth', 'sendPasswordResetEmail'],
    ['database', 'readUser'],
  ] as const)('projects only a known %s operation', (service, operation) => {
    expect(
      inspectError(new FirebaseError('auth/no-user', PRIVATE_MESSAGE, service, operation)),
    ).toStrictEqual({
      source: 'firebase',
      category: 'authentication',
      code: 'auth/no-user',
      service,
      operation,
    });
  });

  test('omits mismatched Firebase operation and unrecognized service independently', () => {
    const mismatch = new FirebaseError('auth/no-user', PRIVATE_MESSAGE, 'auth', 'readUser');
    const invalidService = new FirebaseError(
      'auth/no-user',
      PRIVATE_MESSAGE,
      'database',
      'readUser',
    );
    Object.defineProperty(invalidService, 'service', { value: PRIVATE_MESSAGE });
    expect(inspectError(mismatch)).toStrictEqual({
      source: 'firebase',
      category: 'authentication',
      code: 'auth/no-user',
      service: 'auth',
    });
    expect(inspectError(invalidService)).toStrictEqual({
      source: 'firebase',
      category: 'authentication',
      code: 'auth/no-user',
    });
  });
});

describe('privacy and malformed inputs', () => {
  test.each([
    PRIVATE_MESSAGE,
    'permission_Denied',
    '__proto__',
    'toString',
    'constructor',
    'unknown',
  ])('unknown Firebase code %# is never copied', (code) => {
    const error = new FirebaseError(code, PRIVATE_MESSAGE, 'database', PRIVATE_MESSAGE);
    expect(inspectError(error)).toStrictEqual({
      source: 'firebase',
      category: 'unknown',
      service: 'database',
    });
  });

  test.each([0, 99, 600, 401.5, Infinity, NaN])(
    'omits out-of-range or invalid HTTP status %s',
    (status) => {
      expect(inspectError(new HttpError('HTTP_STATUS', { status }))).toStrictEqual({
        source: 'http',
        category: 'unknown',
        code: 'HTTP_STATUS',
      });
    },
  );

  test('drops spoofed method or incorrectly typed status and status on an unrelated code', () => {
    const error = new HttpError('HTTP_STATUS', { method: 'POST' });
    Object.defineProperty(error, 'method', { value: PRIVATE_MESSAGE });
    Object.defineProperty(error, 'status', { value: '403' });
    expect(inspectError(error)).toStrictEqual({
      source: 'http',
      category: 'unknown',
      code: 'HTTP_STATUS',
    });
    expect(inspectError(new HttpError('TIMEOUT', { method: 'GET', status: 500 }))).toStrictEqual({
      source: 'http',
      category: 'timeout',
      code: 'TIMEOUT',
      method: 'GET',
    });
  });

  test('does not match arbitrary values by code or name', () => {
    const matchingShape = {
      name: 'DatabaseError',
      code: 'TRANSACTION_UNCERTAIN',
      operation: 'transaction',
    };
    const circular: { self?: unknown } = {};
    circular.self = circular;

    for (const input of [
      undefined,
      null,
      PRIVATE_MESSAGE,
      403,
      Symbol('auth/no-user'),
      ['auth/no-user'],
      circular,
      matchingShape,
      Object.assign(new Error(PRIVATE_MESSAGE), matchingShape),
      new (class extends FirebaseError {})('auth/no-user', PRIVATE_MESSAGE),
    ]) {
      expect(inspectError(input)).toStrictEqual(UNKNOWN);
    }
  });

  test('rejects fabricated prototype instances on hosts with native Error branding', () => {
    if (!('isError' in Error) || typeof Error.isError !== 'function') return;

    const spoof = Object.assign(Object.create(DatabaseError.prototype), {
      code: 'TRANSACTION_UNCERTAIN',
      operation: 'transaction',
    });
    expect(inspectError(spoof)).toStrictEqual(UNKNOWN);
    expect(
      inspectError(new Proxy(new DatabaseError('TRANSACTION_UNCERTAIN', 'transaction'), {})),
    ).toStrictEqual(UNKNOWN);
  });

  test('fails closed on changed codes and missing or invalid required properties', () => {
    const badDatabaseCode = new DatabaseError(PRIVATE_MESSAGE as DatabaseErrorCode, 'query');
    const badStorageCode = new StorageError('__proto__' as StorageErrorCode, 'hydrate');
    const badHttpCode = new HttpError(PRIVATE_MESSAGE as HttpErrorCode);
    const badDatabaseOperation = new DatabaseError('TRANSACTION_UNCERTAIN', 'transaction');
    Object.defineProperty(badDatabaseOperation, 'operation', {
      value: { private: PRIVATE_MESSAGE },
    });
    const badFirebaseCode = new FirebaseError('auth/no-user', PRIVATE_MESSAGE);
    Reflect.deleteProperty(badFirebaseCode, 'code');
    const badStorageOperation = new StorageError('INVALID_DATA', 'hydrate');
    Reflect.deleteProperty(badStorageOperation, 'operation');

    for (const error of [
      badDatabaseCode,
      badStorageCode,
      badHttpCode,
      badDatabaseOperation,
      badFirebaseCode,
      badStorageOperation,
    ]) {
      expect(inspectError(error)).toStrictEqual(UNKNOWN);
    }
  });

  test('never invokes allowlisted property getters', () => {
    const errorsAndKeys = [
      [new FirebaseError('auth/no-user', PRIVATE_MESSAGE), 'code'],
      [new FirebaseError('auth/no-user', PRIVATE_MESSAGE, 'auth'), 'operation'],
      [new DatabaseError('QUERY_FAILED', 'query'), 'operation'],
      [new StorageError('READ_FAILED', 'read'), 'operation'],
      [new HttpError('INVALID_RESPONSE', { status: 200 }), 'status'],
    ] as const;

    const get = jest.fn(() => {
      throw new Error(PRIVATE_MESSAGE);
    });
    for (const [error, property] of errorsAndKeys) {
      Object.defineProperty(error, property, { get });
      expect(inspectError(error)).toStrictEqual(UNKNOWN);
    }
    expect(get).not.toHaveBeenCalled();
  });

  test('preserves the cause identity without reading, traversing, or serializing it', () => {
    const call = jest.fn(() => {
      throw new Error(PRIVATE_MESSAGE);
    });
    const cause = { toJSON: call, nativeMessage: PRIVATE_MESSAGE, self: null as unknown };
    cause.self = cause;

    const errors = [
      new FirebaseError('auth/no-user', PRIVATE_MESSAGE, undefined, undefined, cause),
      new DatabaseError('TRANSACTION_UNCERTAIN', 'transaction', cause),
      new StorageError('INVALID_DATA', 'hydrate', cause),
      new HttpError('TIMEOUT', { cause }),
    ];
    for (const error of errors) {
      const descriptor = Object.getOwnPropertyDescriptor(error, 'cause');
      expect(descriptor?.value).toBe(cause);
      expect(JSON.stringify(inspectError(error))).not.toContain(PRIVATE_MESSAGE);
      expect(Object.getOwnPropertyDescriptor(error, 'cause')).toStrictEqual(descriptor);
    }
    expect(call).not.toHaveBeenCalled();
  });

  test('never reads message, stack, cause or other arbitrary properties', () => {
    const get = jest.fn(() => {
      throw new Error(PRIVATE_MESSAGE);
    });
    const error = new DatabaseError('TRANSACTION_UNCERTAIN', 'transaction');
    const hidden = { get };
    Object.defineProperties(error, {
      stack: hidden,
      message: hidden,
      cause: hidden,
      toJSON: hidden,
      [Symbol.toStringTag]: hidden,
    });

    expect(inspectError(error)).toStrictEqual({
      source: 'database',
      category: 'uncertain-outcome',
      code: 'TRANSACTION_UNCERTAIN',
      operation: 'transaction',
    });
    expect(get).not.toHaveBeenCalled();
  });

  test('handles scoped errors and throwing or revoked proxies on engines without Error.isError', () => {
    const brand = Object.getOwnPropertyDescriptor(Error, 'isError');
    Object.defineProperty(Error, 'isError', { value: undefined, configurable: true });
    try {
      const actual = new HttpError('CANCELLED');
      const throwTrap = () => {
        throw new Error(PRIVATE_MESSAGE);
      };
      const revoked = Proxy.revocable(actual, {});
      revoked.revoke();

      expect(inspectError(actual)).toStrictEqual({
        source: 'http',
        category: 'cancelled',
        code: 'CANCELLED',
      });
      expect(inspectError(new Proxy(actual, { getPrototypeOf: throwTrap }))).toStrictEqual(UNKNOWN);
      expect(
        inspectError(new Proxy(actual, { getOwnPropertyDescriptor: throwTrap })),
      ).toStrictEqual(UNKNOWN);
      expect(inspectError(revoked.proxy)).toStrictEqual(UNKNOWN);
    } finally {
      if (brand) Object.defineProperty(Error, 'isError', brand);
      else Reflect.deleteProperty(Error, 'isError');
    }
  });
});
