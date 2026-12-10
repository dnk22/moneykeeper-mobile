import { FB_PATH } from 'core/firebase/database/database.paths';
import { readDefaultData, readUserData } from 'core/firebase/database/database.client';
import { getInitialBanks } from './bank.repository';

jest.mock('core/firebase/database/database.paths', () => ({
  FB_PATH: { DEFAULT_DATA_BANKS: 'default-banks', BANKS: 'banks' },
}));
jest.mock('core/firebase/database/database.client', () => ({
  readDefaultData: jest.fn(),
  readUserData: jest.fn(),
}));

const getDefaults = jest.mocked(readDefaultData);
const getUserBanks = jest.mocked(readUserData);

beforeEach(() => jest.resetAllMocks());

it('reads default banks before user banks and returns the user rows first', async () => {
  const defaults = [{ id: 'default-bank' }];
  const userBanks = [{ id: 'user-bank' }];
  getDefaults.mockResolvedValueOnce(defaults);
  getUserBanks.mockResolvedValueOnce(userBanks);
  const assertActive = jest.fn();

  const result = await getInitialBanks('synthetic-user', assertActive);

  expect(assertActive).toHaveBeenCalledTimes(2);
  expect(assertActive.mock.invocationCallOrder[0]).toBeLessThan(
    getDefaults.mock.invocationCallOrder[0],
  );
  expect(getDefaults.mock.invocationCallOrder[0]).toBeLessThan(
    assertActive.mock.invocationCallOrder[1],
  );
  expect(assertActive.mock.invocationCallOrder[1]).toBeLessThan(
    getUserBanks.mock.invocationCallOrder[0],
  );
  expect(getDefaults).toHaveBeenCalledWith(FB_PATH.DEFAULT_DATA_BANKS);
  expect(getUserBanks).toHaveBeenCalledWith('synthetic-user', FB_PATH.BANKS);
  expect(result).toEqual([...userBanks, ...defaults]);
});

it('does not read user banks if the session becomes stale after the default read', async () => {
  getDefaults.mockResolvedValueOnce([]);
  const assertActive = jest
    .fn()
    .mockImplementationOnce(() => undefined)
    .mockImplementationOnce(() => {
      throw new Error('stale session');
    });

  await expect(getInitialBanks('synthetic-user', assertActive)).rejects.toThrow('stale session');
  expect(getUserBanks).not.toHaveBeenCalled();
});

it('keeps empty fallback behavior for missing snapshots', async () => {
  getDefaults.mockResolvedValueOnce(null);
  getUserBanks.mockResolvedValueOnce(null);

  await expect(getInitialBanks('synthetic-user', jest.fn())).resolves.toEqual([]);
});
