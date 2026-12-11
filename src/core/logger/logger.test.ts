import { FirebaseError } from '../firebase/shared/firebase.error';
import { HttpError } from '../http/shared/http.error';
import { PermissionError } from '../permissions/shared/permission.error';
import { logger } from './index';
import type { AuthSessionLogStage } from './index';

const LEVELS = ['debug', 'info', 'warn', 'error'] as const;
const DEV_FLAG = Object.getOwnPropertyDescriptor(globalThis, '__DEV__');
type UncheckedLog = (event: unknown, error?: unknown, context?: unknown) => void;

function setDev(value: unknown): void {
  Object.defineProperty(globalThis, '__DEV__', {
    value,
    configurable: true,
    writable: true,
  });
}

describe('Logger Core', () => {
  let info: jest.SpyInstance;

  beforeEach(() => {
    setDev(true);
    info = jest.spyOn(console, 'info').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    if (DEV_FLAG) Object.defineProperty(globalThis, '__DEV__', DEV_FLAG);
    else Reflect.deleteProperty(globalThis, '__DEV__');
  });

  it('projects scoped permission diagnostics without logging the native cause', () => {
    const error = new PermissionError('SETTINGS_OPEN_FAILED', 'openSettings', new Error('CANARY_SECRET'));
    logger.warn('contact.settings.openFailed', error);
    expect(info.mock.calls).toEqual([
      ['warn', 'contact.settings.openFailed', {
        source: 'permission',
        category: 'unknown',
        code: 'SETTINGS_OPEN_FAILED',
        operation: 'openSettings',
      }],
    ]);
    expect(JSON.stringify(info.mock.calls)).not.toContain('CANARY_SECRET');
  });

  it.each(LEVELS)('uses the neutral native console for DEV %s diagnostics', (level) => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(logger[level]('contact.settings.openFailed')).toBeUndefined();

    expect(info.mock.calls).toEqual([[level, 'contact.settings.openFailed', {}]]);
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it.each([
    'account.delete.failed',
    'auth.session.failed',
    'contact.settings.openFailed',
    'notification.operation.failed',
    'storage.hydration.failed',
    'storage.legacyPreference.removeFailed',
  ] as const)('recognizes registered event %s without arbitrary message arguments', (event) => {
    logger.debug(event);
    expect(info.mock.calls).toEqual([['debug', event, {}]]);
  });

  it.each<AuthSessionLogStage>([
    'profile',
    'database',
    'categoryMapping',
    'initializeData',
    'session',
    'appSettings',
    'banks',
    'transactionCategories',
    'financialData',
  ])('allows the exact %s stage only on the session event', (stage) => {
    logger.warn('auth.session.failed', undefined, { stage });
    (logger.warn as UncheckedLog)('storage.hydration.failed', undefined, { stage });

    expect(info.mock.calls).toEqual([
      ['warn', 'auth.session.failed', { stage }],
      ['warn', 'storage.hydration.failed', {}],
    ]);
  });

  it.each([false, undefined, null, 'true', 1])(
    'does not touch inputs or the sink when __DEV__ is %p',
    (value) => {
      if (value === undefined) Reflect.deleteProperty(globalThis, '__DEV__');
      else setDev(value);

      const inspect = jest.fn(Reflect.getPrototypeOf);
      const descriptor = jest.fn(Reflect.getOwnPropertyDescriptor);
      const error = new Proxy(new Error('synthetic message'), {
        getPrototypeOf: inspect,
        getOwnPropertyDescriptor: descriptor,
      });
      const context = new Proxy(
        { stage: 'profile' },
        {
          getPrototypeOf: inspect,
          getOwnPropertyDescriptor: descriptor,
        },
      );

      for (const level of LEVELS) {
        logger[level]('auth.session.failed', error, context as { stage: AuthSessionLogStage });
      }

      expect(inspect).not.toHaveBeenCalled();
      expect(descriptor).not.toHaveBeenCalled();
      expect(info).not.toHaveBeenCalled();
    },
  );

  it('does not reach the scoped classifier or look up the console sink in production', () => {
    setDev(false);
    const error = new FirebaseError('auth/network-request-failed', 'CANARY_RAW_MESSAGE');
    const inspectPrototype = jest.spyOn(Object, 'getPrototypeOf');
    const sinkDescriptor = Object.getOwnPropertyDescriptor(console, 'info');
    if (!sinkDescriptor) throw new Error('Expected a console.info descriptor');
    const readSink = jest.fn(() => info);
    Object.defineProperty(console, 'info', { get: readSink, configurable: true });
    try {
      logger.error('account.delete.failed', error);
    } finally {
      Object.defineProperty(console, 'info', sinkDescriptor);
    }

    expect(inspectPrototype).not.toHaveBeenCalledWith(error);
    expect(readSink).not.toHaveBeenCalled();
    expect(info).not.toHaveBeenCalled();
  });

  it.each(['CANARY_EVENT_SECRET', 'auth.session.failed.CANARY_UID', 'toString', '__proto__', 123])(
    'replaces unregistered event %p with a fixed fallback',
    (event) => {
      (logger.warn as UncheckedLog)(event, new Error('CANARY_ERROR_SECRET'), { stage: 'profile' });
      expect(info.mock.calls).toEqual([['warn', 'logger.unknown-event', {}]]);
    },
  );

  it('does not coerce events or inspect unknown-event context', () => {
    const coerce = jest.fn(() => 'auth.session.failed');
    const reflect = jest.fn(() => {
      throw new Error('CANARY_PROXY_TRAP');
    });
    const context = new Proxy({}, { getOwnPropertyDescriptor: reflect, getPrototypeOf: reflect });

    (logger.error as UncheckedLog)(
      { toString: coerce, [Symbol.toPrimitive]: coerce },
      null,
      context,
    );

    expect(coerce).not.toHaveBeenCalled();
    expect(reflect).not.toHaveBeenCalled();
    expect(info.mock.calls).toEqual([['error', 'logger.unknown-event', {}]]);
  });

  it.each([
    'Profile',
    'profile ',
    'profile_CANARY_UID_9',
    'CANARY@example.invalid',
    987654.32,
    ['profile'],
    { toString: () => 'profile' },
  ])('omits arbitrary stage value %p without coercion', (stage) => {
    (logger.warn as UncheckedLog)('auth.session.failed', undefined, { stage });
    expect(info.mock.calls).toEqual([['warn', 'auth.session.failed', {}]]);
  });

  it('does not read inherited, getter, array, nested, circular or proxy metadata', () => {
    const getter = jest.fn(() => {
      throw new Error('CANARY_GETTER');
    });
    const inherited = Object.create({ stage: 'profile' });
    const context = {
      get stage() {
        return getter();
      },
      get token() {
        return getter();
      },
      toJSON: getter,
      nested: { stage: 'profile' },
    };
    Object.assign(context, { circular: context });
    const array = Object.assign([], { stage: 'profile' });
    const hostile = new Proxy({}, { getOwnPropertyDescriptor: getter, ownKeys: getter });
    const revoked = Proxy.revocable({}, {});
    revoked.revoke();

    for (const invalid of [inherited, context, { context }, array, hostile, revoked.proxy]) {
      (logger.warn as UncheckedLog)('auth.session.failed', undefined, invalid);
    }

    expect(getter).toHaveBeenCalledTimes(1); // Only the hostile proxy's fixed descriptor trap.
    expect(getter).toHaveBeenCalledWith(expect.any(Object), 'stage');
    expect(info.mock.calls).toEqual(Array(6).fill(['warn', 'auth.session.failed', {}]));
  });

  it('only requests the approved stage field from a transparent context', () => {
    const descriptor = jest.fn(Reflect.getOwnPropertyDescriptor);
    const read = jest.fn(Reflect.get);
    const ownKeys = jest.fn(Reflect.ownKeys);
    const context = new Proxy(
      { stage: 'database', uid: 'CANARY_UID_9', message: 'CANARY_MESSAGE' },
      { getOwnPropertyDescriptor: descriptor, get: read, ownKeys },
    );

    (logger.warn as UncheckedLog)('auth.session.failed', undefined, context);

    expect(descriptor).toHaveBeenCalledTimes(1);
    expect(descriptor.mock.calls[0][1]).toBe('stage');
    expect(read).not.toHaveBeenCalled();
    expect(ownKeys).not.toHaveBeenCalled();
    expect(info.mock.calls).toEqual([['warn', 'auth.session.failed', { stage: 'database' }]]);
  });

  it('emits only allowlisted own fields and keeps original causes untouched', () => {
    const privateData = {
      uid: 'CANARY_UID_9',
      email: 'canary@example.invalid',
      pin: 'CANARY_PIN_9',
      token: 'CANARY_TOKEN_9',
      path: 'file:///CANARY_DB_PATH/local.db',
      sql: 'SELECT CANARY_SQL',
      amount: 987654.32,
      request: { url: 'https://example.invalid/?secret=CANARY_URL' },
    };
    const toJSON = jest.fn(() => {
      throw new Error('CANARY_SERIALIZER');
    });
    const cause = { privateData, toJSON };
    Object.assign(cause, { circular: cause });
    const error = new FirebaseError(
      'auth/network-request-failed',
      'CANARY_RAW_MESSAGE',
      'auth',
      'signIn',
      cause,
    );
    error.name = 'CANARY_RAW_NAME';
    error.stack = 'CANARY_RAW_STACK';

    (logger.warn as UncheckedLog)('auth.session.failed', error, {
      stage: 'profile',
      service: 'database',
      status: 418,
      ...privateData,
    });
    expect(info.mock.calls).toEqual([
      [
        'warn',
        'auth.session.failed',
        {
          source: 'firebase',
          category: 'network',
          code: 'auth/network-request-failed',
          service: 'auth',
          operation: 'signIn',
          stage: 'profile',
        },
      ],
    ]);
    expect(JSON.stringify(info.mock.calls)).not.toMatch(/CANARY|example\.invalid|987654\.32/i);
    expect(toJSON).not.toHaveBeenCalled();
    expect(Object.getOwnPropertyDescriptor(error, 'cause')?.value).toBe(cause);
  });

  it('only emits legitimate method and HTTP status, never an injected response', () => {
    logger.error(
      'account.delete.failed',
      new HttpError('HTTP_STATUS', {
        method: 'GET',
        status: 403,
        cause: { response: 'CANARY_RESPONSE' },
      }),
    );
    expect(info.mock.calls).toEqual([
      [
        'error',
        'account.delete.failed',
        { source: 'http', category: 'permission', code: 'HTTP_STATUS', method: 'GET', status: 403 },
      ],
    ]);
  });

  it('drops spoofed or unknown error codes and hostile error payloads', () => {
    const fake = {
      name: 'FirebaseError',
      code: 'auth/network-request-failed',
      service: 'auth',
      operation: 'signIn',
    };
    const unknownCode = new FirebaseError('auth/CANARY_CODE_9', 'CANARY_RAW_MESSAGE');
    const revoked = Proxy.revocable(new Error('CANARY_RAW_MESSAGE'), {});
    revoked.revoke();

    for (const error of [fake, unknownCode, revoked.proxy]) {
      logger.error('account.delete.failed', error);
    }

    expect(info.mock.calls).toEqual([
      ['error', 'account.delete.failed', { source: 'unknown', category: 'unknown' }],
      ['error', 'account.delete.failed', { source: 'firebase', category: 'unknown' }],
      ['error', 'account.delete.failed', { source: 'unknown', category: 'unknown' }],
    ]);
  });

  it('does not let a throwing sink replace the caller’s original failure', () => {
    const original = new Error('Synthetic operation failed');
    const sinkFailure = new Error('Synthetic sink failure');
    info.mockImplementation(() => {
      throw sinkFailure;
    });

    function failOperation() {
      try {
        throw original;
      } catch (error) {
        logger.error('account.delete.failed', error);
        throw error;
      }
    }

    expect.assertions(2);
    try {
      failOperation();
    } catch (error) {
      expect(error).toBe(original);
    }
    expect(info).toHaveBeenCalledTimes(1);
  });

  it('does not mutate console or expose a production override', () => {
    const methods = LEVELS.map((level) => console[level]);

    logger.info('contact.settings.openFailed');

    expect(LEVELS.map((level) => console[level])).toEqual(methods);
    expect(Object.keys(logger)).toEqual(LEVELS);
    expect(Object.isFrozen(logger)).toBe(true);
  });
});
