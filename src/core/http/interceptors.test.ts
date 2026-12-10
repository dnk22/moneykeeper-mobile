import { AxiosError } from 'axios';
import type { AxiosAdapter } from 'axios';
import { setAuthFailureHandler } from './auth-failure';
import { authService } from './auth-token-storage';
import axiosService from './index';

jest.mock('./auth-token-storage', () => ({
  authService: {
    getAccessToken: jest.fn().mockResolvedValue('old-synthetic-access-token'),
    getRefreshToken: jest.fn().mockResolvedValue('old-synthetic-refresh-token'),
    setTokens: jest.fn().mockResolvedValue(undefined),
    clearTokens: jest.fn().mockResolvedValue(undefined),
  },
}));

// HTTP is exercised through the production Axios singleton, replacing only the
// native transport and storage. It does not contact an API or read a real token.
const client = axiosService.getAxiosInstance();
const originalAdapter = client.defaults.adapter;
const tokens = { access_token: 'synthetic-access', refresh_token: 'synthetic-refresh' };

function respond(config: Parameters<AxiosAdapter>[0], status: number, data: object) {
  const response = { data, status, statusText: '', headers: {}, config };
  if (status >= 400) {
    throw new AxiosError('Synthetic HTTP rejection', undefined, config, undefined, response);
  }
  return response;
}

afterEach(() => {
  client.defaults.adapter = originalAdapter;
  setAuthFailureHandler(() => undefined);
  jest.clearAllMocks();
  jest.useRealTimers();
});

it('coordinates simultaneous refreshes and retries each original request', async () => {
  let refreshCount = 0;
  let finishRefresh: () => void = () => undefined;
  const refreshPending = new Promise<void>((resolve) => {
    finishRefresh = resolve;
  });
  const attempts = new Map<string, number>();
  client.defaults.adapter = async (config) => {
    if (config.url === '/auth/refresh') {
      refreshCount++;
      expect(config.method).toBe('post');
      expect(Object.keys(JSON.parse(config.data))).toEqual(['refresh_token']);
      await refreshPending;
      return respond(config, 200, { data: tokens });
    }
    const url = config.url ?? '';
    const count = (attempts.get(url) ?? 0) + 1;
    attempts.set(url, count);
    return count === 1 ? respond(config, 401, {}) : respond(config, 200, { data: url });
  };

  const results = Promise.all([axiosService.get('/synthetic-a'), axiosService.get('/synthetic-b')]);
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  expect(refreshCount).toBe(1);
  expect([...attempts.values()]).toEqual([1, 1]);
  expect(authService.getRefreshToken).toHaveBeenCalledTimes(1);

  finishRefresh();
  await expect(results).resolves.toEqual([{ data: '/synthetic-a' }, { data: '/synthetic-b' }]);
  expect([...attempts.values()]).toEqual([2, 2]);
  expect(authService.setTokens).toHaveBeenCalledWith(tokens);
  expect(authService.clearTokens).not.toHaveBeenCalled();
});

it('starts clearing tokens before notifying App and preserves the refresh rejection', async () => {
  const events: string[] = [];
  jest.mocked(authService.clearTokens).mockImplementationOnce(async () => {
    events.push('clear');
  });
  setAuthFailureHandler(() => events.push('notify'));
  client.defaults.adapter = async (config) =>
    config.url === '/auth/refresh'
      ? respond(config, 403, { message: 'Synthetic refresh denied', code: 'REFRESH_DENIED' })
      : respond(config, 401, {});

  await expect(axiosService.get('/synthetic')).rejects.toEqual({
    status: 403,
    message: 'Synthetic refresh denied',
    code: 'REFRESH_DENIED',
  });
  expect(events).toEqual(['clear', 'notify']);
  expect(authService.setTokens).not.toHaveBeenCalled();
});

it('retains three exponential retries and formats the final HTTP error', async () => {
  jest.useFakeTimers();
  const start = Date.now();
  const attempts: number[] = [];
  client.defaults.adapter = async (config) => {
    attempts.push(Date.now() - start);
    return respond(config, 429, {
      message: 'Synthetic rate limit',
      code: 'RATE_LIMITED',
      errors: { request: ['Limit reached'] },
    });
  };

  const rejection = expect(axiosService.get('/synthetic')).rejects.toEqual({
    status: 429,
    message: 'Synthetic rate limit',
    code: 'RATE_LIMITED',
    errors: { request: ['Limit reached'] },
  });
  await jest.advanceTimersByTimeAsync(7000);
  await rejection;
  expect(attempts).toEqual([0, 1000, 3000, 7000]);
  expect(authService.clearTokens).not.toHaveBeenCalled();
});
