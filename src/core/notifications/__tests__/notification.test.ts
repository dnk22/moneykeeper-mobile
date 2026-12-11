import type { NotificationHandler } from 'expo-notifications';

const mockProviderImported = jest.fn();
const mockPlatform: { OS: string } = { OS: 'ios' };

jest.mock('react-native', () => ({ Platform: mockPlatform }));
jest.mock('expo-notifications', () => {
  mockProviderImported();
  return {
    AndroidImportance: { DEFAULT: 5, LOW: 4 },
    IosAuthorizationStatus: {
      NOT_DETERMINED: 0,
      DENIED: 1,
      AUTHORIZED: 2,
      PROVISIONAL: 3,
      EPHEMERAL: 4,
    },
    SchedulableTriggerInputTypes: { DAILY: 'daily', DATE: 'date', WEEKLY: 'weekly' },
    cancelScheduledNotificationAsync: jest.fn(),
    dismissNotificationAsync: jest.fn(),
    getAllScheduledNotificationsAsync: jest.fn().mockResolvedValue([]),
    getNextTriggerDateAsync: jest.fn().mockResolvedValue(null),
    getNotificationChannelAsync: jest.fn().mockResolvedValue(null),
    getPermissionsAsync: jest.fn().mockResolvedValue(mockIosPermission(2)),
    requestPermissionsAsync: jest.fn().mockResolvedValue(mockIosPermission(1, false)),
    scheduleNotificationAsync: jest.fn().mockResolvedValue('provider-id'),
    setNotificationChannelAsync: jest.fn().mockResolvedValue({ id: 'channel' }),
    setNotificationHandler: jest.fn<void, [NotificationHandler | null]>(),
  };
});

type Core = typeof import('../index');
type SdkMethod =
  | 'cancelScheduledNotificationAsync'
  | 'dismissNotificationAsync'
  | 'getAllScheduledNotificationsAsync'
  | 'getNextTriggerDateAsync'
  | 'getNotificationChannelAsync'
  | 'getPermissionsAsync'
  | 'requestPermissionsAsync'
  | 'scheduleNotificationAsync'
  | 'setNotificationChannelAsync';

type ProviderMock = Record<SdkMethod, jest.Mock> & {
  setNotificationHandler: jest.Mock<void, [NotificationHandler | null]>;
};
const sdk = () => jest.requireMock<ProviderMock>('expo-notifications');
const FIXTURE = { id: 'fixture-a', title: 'Fixture', body: 'A synthetic reminder' };
const DAILY = { type: 'daily', hour: 0, minute: 59 } as const;
const WEEKLY = { type: 'weekly', weekday: 7, hour: 23, minute: 0 } as const;
const NOW = 1_900_000_000_350;

function mockIosPermission(status: number, canAskAgain = true) {
  return {
    // Provisional and ephemeral can have a false root granted flag in the real SDK.
    granted: status === 2,
    status: status === 2 ? 'granted' : 'undetermined',
    canAskAgain,
    expires: 'never',
    ios: { status, allowsAlert: null, allowsSound: false },
  } as const;
}

function expectFailure(code: string, operation: string) {
  return expect.objectContaining({ name: 'NotificationError', code, operation });
}

describe('Notification Core', () => {
  let core: Core;
  let diagnostics: jest.SpyInstance;

  beforeEach(() => {
    jest.resetModules();
    mockProviderImported.mockClear();
    mockPlatform.OS = 'ios';
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    diagnostics = jest.spyOn(console, 'info').mockImplementation(() => undefined);
    core = require('../index');
  });

  afterEach(() => jest.restoreAllMocks());

  it('loads neither Expo runtime nor the native handler when importing Core', async () => {
    expect(mockProviderImported).not.toHaveBeenCalled();
    await expect(core.cancelScheduledNotifications([])).resolves.toBeUndefined();
    expect(mockProviderImported).not.toHaveBeenCalled();
  });

  it.each([
    { ...FIXTURE, id: '  ' },
    { ...FIXTURE, title: 7 },
    { ...FIXTURE, body: null },
    { ...FIXTURE, sound: 'default' },
    null,
  ])('rejects malformed content before loading Expo (%p)', async (input) => {
    await expect(
      core.displayNotification(input as Parameters<Core['displayNotification']>[0]),
    ).rejects.toEqual(expectFailure('INVALID_REQUEST', 'display'));
    expect(mockProviderImported).not.toHaveBeenCalled();
  });

  it.each([
    { type: 'once', timestamp: NOW },
    { type: 'once', timestamp: Infinity },
    { type: 'once', timestamp: NOW + 1.5 },
    { type: 'once', timestamp: 8_640_000_000_000_001 },
    { type: 'daily', hour: 24, minute: 0 },
    { type: 'daily', hour: 0, minute: -1 },
    { type: 'daily', hour: 0, minute: 0.5 },
    { type: 'weekly', weekday: 0, hour: 0, minute: 0 },
    { type: 'weekly', weekday: 8, hour: 0, minute: 0 },
    { type: 'monthly', day: 1 },
    { type: 'interval', seconds: 45 },
    null,
  ])(
    'rejects an invalid schedule or next-date trigger without loading Expo (%p)',
    async (input) => {
      const trigger = input as Parameters<Core['getNextTriggerDate']>[0];
      await expect(core.scheduleNotification({ ...FIXTURE, trigger })).rejects.toEqual(
        expectFailure('INVALID_TRIGGER', 'schedule'),
      );
      await expect(core.getNextTriggerDate(trigger)).rejects.toEqual(
        expectFailure('INVALID_TRIGGER', 'nextTriggerDate'),
      );
      expect(mockProviderImported).not.toHaveBeenCalled();
    },
  );

  it('uses a native immediate request with default silence and returns the provider identifier', async () => {
    await expect(core.displayNotification(FIXTURE)).resolves.toBe('provider-id');
    expect(sdk().getPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(sdk().scheduleNotificationAsync).toHaveBeenCalledWith({
      identifier: FIXTURE.id,
      content: { title: FIXTURE.title, body: FIXTURE.body, sound: false },
      trigger: null,
    });
    expect(sdk().requestPermissionsAsync).not.toHaveBeenCalled();
    expect(sdk().setNotificationHandler.mock.calls).toEqual([[null]]);
  });

  it('maps iOS once to epoch milliseconds and retains the original instant for queries', async () => {
    const timestamp = NOW + 80_100;
    await core.scheduleNotification({
      ...FIXTURE,
      sound: true,
      trigger: { type: 'once', timestamp },
    });
    expect(sdk().scheduleNotificationAsync).toHaveBeenCalledWith({
      identifier: FIXTURE.id,
      content: {
        title: FIXTURE.title,
        body: FIXTURE.body,
        sound: true,
        data: { moneykeeperOnceTimestamp: timestamp },
      },
      trigger: { type: 'date', date: 1_900_000_081_000 },
    });
  });

  it.each([DAILY, WEEKLY, { ...WEEKLY, weekday: 1 }])(
    'passes the calendar schedule %p to iOS',
    async (trigger) => {
      await core.scheduleNotification({ ...FIXTURE, trigger });
      expect(sdk().scheduleNotificationAsync).toHaveBeenCalledWith(
        expect.objectContaining({ trigger }),
      );
    },
  );

  it('uses silent and audible channels independently without overwriting an existing channel', async () => {
    mockPlatform.OS = 'android';
    sdk().getPermissionsAsync.mockResolvedValue({
      status: 'granted',
      granted: true,
      canAskAgain: true,
      expires: 'never',
    });
    sdk()
      .getNotificationChannelAsync.mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'moneykeeper-local-sound' });

    await core.displayNotification(FIXTURE);
    await core.scheduleNotification({ ...FIXTURE, sound: true, trigger: WEEKLY });
    expect(sdk().getNotificationChannelAsync.mock.calls).toEqual([
      ['moneykeeper-local-silent'],
      ['moneykeeper-local-sound'],
    ]);
    expect(sdk().setNotificationChannelAsync).toHaveBeenCalledTimes(1);
    expect(sdk().setNotificationChannelAsync).toHaveBeenCalledWith(
      'moneykeeper-local-silent',
      expect.objectContaining({ sound: null, enableVibrate: false, showBadge: false }),
    );
    expect(sdk().scheduleNotificationAsync).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ trigger: { channelId: 'moneykeeper-local-silent' } }),
    );
    expect(sdk().scheduleNotificationAsync).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        trigger: { ...WEEKLY, channelId: 'moneykeeper-local-sound', delivery: 'bestEffort' },
      }),
    );
  });

  it.each([
    [0, 'undetermined'],
    [1, 'denied'],
    [2, 'granted'],
    [3, 'provisional'],
    [4, 'ephemeral'],
  ])('maps iOS detailed status %s to %s', async (rawStatus, status) => {
    sdk().getPermissionsAsync.mockResolvedValue(mockIosPermission(rawStatus));
    await expect(core.getNotificationPermissions()).resolves.toEqual({
      status,
      canAskAgain: true,
      allowsAlert: null,
      allowsSound: false,
    });
  });

  it.each([3, 4])(
    'allows limited iOS authorization %s without implicitly prompting',
    async (status) => {
      sdk().getPermissionsAsync.mockResolvedValue(mockIosPermission(status));
      await expect(core.displayNotification(FIXTURE)).resolves.toBe('provider-id');
      expect(sdk().requestPermissionsAsync).not.toHaveBeenCalled();
    },
  );

  it('fails closed on a denied status, prompts only when requested, and returns normal denial', async () => {
    sdk().getPermissionsAsync.mockResolvedValue(mockIosPermission(1, false));
    await expect(core.displayNotification(FIXTURE)).rejects.toEqual(
      expectFailure('PERMISSION_DENIED', 'display'),
    );
    await expect(core.scheduleNotification({ ...FIXTURE, trigger: DAILY })).rejects.toEqual(
      expectFailure('PERMISSION_DENIED', 'schedule'),
    );
    expect(sdk().scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(sdk().requestPermissionsAsync).not.toHaveBeenCalled();

    await expect(core.requestNotificationPermissions()).resolves.toMatchObject({
      status: 'denied',
      canAskAgain: false,
    });
    expect(sdk().requestPermissionsAsync).toHaveBeenCalledWith({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
      android: {},
    });
  });

  it('uses Android effective denial even when the OS runtime permission flag is granted', async () => {
    mockPlatform.OS = 'android';
    sdk().getPermissionsAsync.mockResolvedValue({
      status: 'denied',
      granted: true,
      canAskAgain: false,
      expires: 'never',
    });
    await expect(core.getNotificationPermissions()).resolves.toMatchObject({ status: 'denied' });
    await expect(core.displayNotification(FIXTURE)).rejects.toEqual(
      expectFailure('PERMISSION_DENIED', 'display'),
    );
    expect(sdk().getNotificationChannelAsync).not.toHaveBeenCalled();
  });

  it('creates an Android channel before the explicit permission request', async () => {
    mockPlatform.OS = 'android';
    sdk().requestPermissionsAsync.mockResolvedValue({
      status: 'denied',
      granted: false,
      canAskAgain: true,
      expires: 'never',
    });
    await expect(core.requestNotificationPermissions()).resolves.toMatchObject({
      status: 'denied',
    });
    expect(sdk().setNotificationChannelAsync.mock.invocationCallOrder[0]).toBeLessThan(
      sdk().requestPermissionsAsync.mock.invocationCallOrder[0],
    );
  });

  it('rejects malformed permissions and distinguishes an unavailable platform', async () => {
    sdk().getPermissionsAsync.mockResolvedValue(mockIosPermission(99));
    await expect(core.displayNotification(FIXTURE)).rejects.toEqual(
      expectFailure('PERMISSION_CHECK_FAILED', 'checkPermission'),
    );
    expect(sdk().scheduleNotificationAsync).not.toHaveBeenCalled();

    mockPlatform.OS = 'web';
    await expect(core.getNotificationPermissions()).resolves.toMatchObject({
      status: 'unavailable',
      canAskAgain: false,
    });
    await expect(core.getNextTriggerDate(DAILY)).rejects.toEqual(
      expectFailure('QUERY_FAILED', 'nextTriggerDate'),
    );
  });

  it('validates a whole cancellation batch before effects and uses exact IDs only', async () => {
    await expect(core.cancelScheduledNotifications(['fixture-a', ''])).rejects.toEqual(
      expectFailure('INVALID_REQUEST', 'cancel'),
    );
    expect(mockProviderImported).not.toHaveBeenCalled();
    await core.cancelScheduledNotifications(['fixture', 'fixture-a', 'fixture', ' fixture ']);
    await core.cancelScheduledNotification('fixture-');
    await core.dismissNotification('fixture-a');
    expect(sdk().cancelScheduledNotificationAsync.mock.calls).toEqual([
      ['fixture'],
      ['fixture-a'],
      [' fixture '],
      ['fixture-'],
    ]);
    expect(sdk().dismissNotificationAsync.mock.calls).toEqual([['fixture-a']]);
  });

  it('reports partial cancellation and skips the remaining IDs after a failure', async () => {
    const cause = new Error('private details');
    sdk()
      .cancelScheduledNotificationAsync.mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(cause);
    await expect(core.cancelScheduledNotifications(['a', 'b', 'c'])).rejects.toMatchObject({
      code: 'CANCEL_FAILED',
      operation: 'cancel',
      cause,
    });
    expect(sdk().cancelScheduledNotificationAsync.mock.calls).toEqual([['a'], ['b']]);
  });

  it('projects iOS calendar, owned once, Android date and unknown triggers without raw payloads', async () => {
    const timestamp = NOW + 60_000;
    sdk().getAllScheduledNotificationsAsync.mockResolvedValue([
      {
        identifier: 'a',
        trigger: {
          type: 'calendar',
          repeats: true,
          dateComponents: { hour: 0, minute: 59, calendar: null },
        },
      },
      {
        identifier: 'b',
        trigger: {
          type: 'calendar',
          repeats: true,
          dateComponents: { weekday: 7, hour: 23, minute: 0 },
        },
      },
      {
        identifier: 'c',
        trigger: { type: 'timeInterval', repeats: false, seconds: 60 },
        content: { data: { moneykeeperOnceTimestamp: timestamp, secret: 'canary' } },
      },
      { identifier: 'd', trigger: { type: 'date', value: timestamp } },
      {
        identifier: 'e',
        trigger: {
          type: 'calendar',
          repeats: true,
          dateComponents: { day: 2, hour: 0, minute: 59 },
        },
      },
      { identifier: 'f', trigger: { type: 'timeInterval', repeats: false, seconds: 60 } },
      {
        identifier: 'g',
        trigger: {
          type: 'calendar',
          repeats: true,
          dateComponents: { hour: 4, minute: 5, timeZone: 'Asia/Tokyo' },
        },
        content: { title: 'Old reminder', body: '' },
      },
    ]);

    const result = await core.getScheduledNotifications();
    expect(result.map(({ trigger }) => trigger)).toEqual([
      DAILY,
      WEEKLY,
      { type: 'once', timestamp },
      { type: 'once', timestamp },
      { type: 'unknown' },
      { type: 'unknown' },
      { type: 'unknown' },
    ]);
    expect(result[2]).toEqual({
      id: 'c',
      title: null,
      body: null,
      trigger: { type: 'once', timestamp },
    });
    expect(result[6]).toMatchObject({ id: 'g', title: 'Old reminder', body: '' });
    await expect(core.getScheduledNotificationIds()).resolves.toEqual([
      'a',
      'b',
      'c',
      'd',
      'e',
      'f',
      'g',
    ]);
  });

  it('distinguishes an empty pending list and no next date from technical failures', async () => {
    const timestamp = NOW + 60_000;
    await expect(core.getScheduledNotifications()).resolves.toEqual([]);
    await expect(core.getNextTriggerDate(DAILY)).resolves.toBeNull();
    sdk()
      .getNextTriggerDateAsync.mockResolvedValueOnce(timestamp)
      .mockRejectedValueOnce(new Error());
    await expect(core.getNextTriggerDate(WEEKLY)).resolves.toBe(timestamp);
    await expect(core.getNextTriggerDate(WEEKLY)).rejects.toEqual(
      expectFailure('QUERY_FAILED', 'nextTriggerDate'),
    );
    sdk().getAllScheduledNotificationsAsync.mockRejectedValueOnce(new Error());
    await expect(core.getScheduledNotificationIds()).rejects.toEqual(
      expectFailure('QUERY_FAILED', 'query'),
    );
  });

  it('registers the app foreground handler only once and avoids badge or silent-sound mutations', async () => {
    expect(mockProviderImported).not.toHaveBeenCalled();
    await Promise.all([core.initializeNotificationHandler(), core.initializeNotificationHandler()]);
    expect(sdk().setNotificationHandler.mock.calls).toEqual([[null], [expect.any(Object)]]);
    expect(sdk().requestPermissionsAsync).not.toHaveBeenCalled();
    const [handler] = sdk().setNotificationHandler.mock.calls[1];
    if (!handler) throw new Error('Handler missing');
    const fixture = { request: { content: { sound: null } } } as Parameters<
      NotificationHandler['handleNotification']
    >[0];
    await expect(handler.handleNotification(fixture)).resolves.toEqual({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    });
    const audible = { request: { content: { sound: 'default' } } } as typeof fixture;
    await expect(handler.handleNotification(audible)).resolves.toMatchObject({
      shouldPlaySound: true,
    });
    handler.handleError?.(
      'PRIVATE_ID',
      new Error('PRIVATE_BODY') as Parameters<NonNullable<NotificationHandler['handleError']>>[1],
    );
    expect(diagnostics.mock.calls).toEqual([
      [
        'warn',
        'notification.operation.failed',
        {
          source: 'notification',
          category: 'unknown',
          code: 'DISPLAY_FAILED',
          operation: 'display',
        },
      ],
    ]);
  });

  it('propagates a single scoped technical error without leaking the native cause or caller data', async () => {
    const cause = new Error('PRIVATE_ID PRIVATE_TITLE PRIVATE_BODY');
    sdk().scheduleNotificationAsync.mockRejectedValueOnce(cause);
    const error: unknown = await core
      .displayNotification(FIXTURE)
      .catch((failure: unknown) => failure);
    expect(error).toBeInstanceOf(core.NotificationError);
    expect(error).toMatchObject({ code: 'DISPLAY_FAILED', operation: 'display', cause });
    expect(Object.getOwnPropertyDescriptor(error, 'cause')?.enumerable).toBe(false);
    expect(diagnostics.mock.calls).toEqual([
      [
        'warn',
        'notification.operation.failed',
        {
          source: 'notification',
          category: 'unknown',
          code: 'DISPLAY_FAILED',
          operation: 'display',
        },
      ],
    ]);
    expect(sdk().scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  });
});
