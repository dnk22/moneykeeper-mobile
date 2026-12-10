import { getSecureItem, removeSecureItem, setSecureItem } from 'core/storage';
import { AuthService, authService } from './auth-token-storage';

jest.mock('core/storage', () => ({
  getSecureItem: jest.fn(),
  setSecureItem: jest.fn(),
  removeSecureItem: jest.fn(),
}));

const read = jest.mocked(getSecureItem);
const write = jest.mocked(setSecureItem);
const remove = jest.mocked(removeSecureItem);
const tokens = { access_token: 'synthetic-access', refresh_token: 'synthetic-refresh' };

beforeEach(() => jest.resetAllMocks());

it('preserves the HTTP singleton and the existing Keychain services', async () => {
  expect(AuthService.getInstance()).toBe(authService);
  read.mockResolvedValueOnce(tokens.access_token).mockResolvedValueOnce(tokens.refresh_token);

  await expect(authService.getAccessToken()).resolves.toBe(tokens.access_token);
  await expect(authService.getRefreshToken()).resolves.toBe(tokens.refresh_token);
  expect(read.mock.calls).toEqual([['access_token'], ['refresh_token']]);
});

it('retains the existing access token presence check and propagates read failures', async () => {
  const cause = new Error('synthetic failure');
  read
    .mockResolvedValueOnce(undefined)
    .mockResolvedValueOnce(tokens.access_token)
    .mockRejectedValueOnce(cause);

  await expect(authService.hasValidAccessToken()).resolves.toBe(false);
  await expect(authService.hasValidAccessToken()).resolves.toBe(true);
  await expect(authService.hasValidAccessToken()).rejects.toBe(cause);
});

it('awaits the access token write before writing the refresh token', async () => {
  let finishAccess: () => void = () => undefined;
  write.mockReturnValueOnce(
    new Promise<void>((resolve) => {
      finishAccess = resolve;
    }),
  );
  write.mockResolvedValueOnce(undefined);

  const completion = authService.setTokens(tokens);
  expect(write.mock.calls).toEqual([['access_token', tokens.access_token]]);

  finishAccess();
  await expect(completion).resolves.toBeUndefined();
  expect(write.mock.calls).toEqual([
    ['access_token', tokens.access_token],
    ['refresh_token', tokens.refresh_token],
  ]);
});

it('does not attempt the refresh write if the access write fails', async () => {
  const cause = new Error('synthetic write failure');
  write.mockRejectedValueOnce(cause);

  await expect(authService.setTokens(tokens)).rejects.toBe(cause);
  expect(write.mock.calls).toEqual([['access_token', tokens.access_token]]);
});

it('propagates a refresh write failure without adding rollback policy', async () => {
  const cause = new Error('synthetic write failure');
  write.mockResolvedValueOnce(undefined).mockRejectedValueOnce(cause);

  await expect(authService.setTokens(tokens)).rejects.toBe(cause);
  expect(write.mock.calls).toEqual([
    ['access_token', tokens.access_token],
    ['refresh_token', tokens.refresh_token],
  ]);
  expect(remove).not.toHaveBeenCalled();
});

it('starts both removals and propagates failure', async () => {
  const cause = new Error('synthetic removal failure');
  remove.mockRejectedValueOnce(cause).mockResolvedValueOnce(undefined);

  const completion = authService.clearTokens();
  expect(remove.mock.calls).toEqual([['access_token'], ['refresh_token']]);
  await expect(completion).rejects.toBe(cause);
});
