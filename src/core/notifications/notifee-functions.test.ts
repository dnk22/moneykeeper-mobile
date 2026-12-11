import notifee from '@notifee/react-native';
import { getAllTriggerNotifications } from './notifee-functions';

jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: { getTriggerNotificationIds: jest.fn() },
}));

it('keeps listing triggers void without printing notification IDs', async () => {
  const getIds = jest.mocked(notifee.getTriggerNotificationIds);
  getIds.mockResolvedValueOnce(['SYNTHETIC_PRIVATE_NOTIFICATION']);
  const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
  try {
    await expect(getAllTriggerNotifications()).resolves.toBeUndefined();
    expect(getIds).toHaveBeenCalledTimes(1);
    expect(log).not.toHaveBeenCalled();
  } finally {
    log.mockRestore();
  }
});

it('preserves the original rejection when the dormant trigger lookup fails', async () => {
  const original = new Error('synthetic Notifee failure');
  jest.mocked(notifee.getTriggerNotificationIds).mockRejectedValueOnce(original);
  await expect(getAllTriggerNotifications()).rejects.toBe(original);
});
