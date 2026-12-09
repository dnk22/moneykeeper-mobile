import { FB_PATH } from 'core/firebase/config';
import { databaseService } from 'services/firebase/services/database';
import { getInitialBanks } from './bank.repository';

jest.mock('core/firebase/config', () => ({
  FB_PATH: { DEFAULT_DATA_BANKS: 'default-banks', BANKS: 'banks' },
}));
jest.mock('services/firebase/services/database', () => ({
  databaseService: { getDefaultPath: jest.fn(), get: jest.fn() },
}));

const getDefaults = jest.mocked(databaseService.getDefaultPath);
const getUserBanks = jest.mocked(databaseService.get);

beforeEach(() => jest.resetAllMocks());

it('reads default banks before user banks and returns the user rows first', async () => {
  const defaults = [{ id: 'default-bank' }];
  const userBanks = [{ id: 'user-bank' }];
  getDefaults.mockResolvedValueOnce({ data: defaults, error: null });
  getUserBanks.mockResolvedValueOnce({ data: userBanks, error: null });
  const assertActive = jest.fn();

  const result = await getInitialBanks(assertActive);

  expect(assertActive).toHaveBeenCalledTimes(2);
  expect(assertActive.mock.invocationCallOrder[0]).toBeLessThan(getDefaults.mock.invocationCallOrder[0]);
  expect(getDefaults.mock.invocationCallOrder[0]).toBeLessThan(assertActive.mock.invocationCallOrder[1]);
  expect(assertActive.mock.invocationCallOrder[1]).toBeLessThan(getUserBanks.mock.invocationCallOrder[0]);
  expect(getDefaults).toHaveBeenCalledWith(FB_PATH.DEFAULT_DATA_BANKS);
  expect(getUserBanks).toHaveBeenCalledWith(FB_PATH.BANKS);
  expect(result).toEqual([...userBanks, ...defaults]);
});

it('does not read user banks if the session becomes stale after the default read', async () => {
  getDefaults.mockResolvedValueOnce({ data: [], error: null });
  const assertActive = jest.fn()
    .mockImplementationOnce(() => undefined)
    .mockImplementationOnce(() => { throw new Error('stale session'); });

  await expect(getInitialBanks(assertActive)).rejects.toThrow('stale session');
  expect(getUserBanks).not.toHaveBeenCalled();
});

it('keeps empty fallback behavior for missing snapshots', async () => {
  getDefaults.mockResolvedValueOnce({ data: null, error: null });
  getUserBanks.mockResolvedValueOnce({ data: null, error: null });

  await expect(getInitialBanks(jest.fn())).resolves.toEqual([]);
});
