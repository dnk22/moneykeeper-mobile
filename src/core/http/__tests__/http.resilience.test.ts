import { createRequestScope, resolveTimeoutMs } from '../shared/http.abort';
import { HttpError } from '../shared/http.error';
import { getRetryDelay, resolveRetries } from '../shared/http.retry';
import type { HttpMethod } from '../shared/http.types';

function httpStatus(status: number, method: HttpMethod = 'GET'): HttpError {
  return new HttpError('HTTP_STATUS', { method, status });
}

describe('request deadline and cancellation', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('validates the default and bounded explicit deadlines', () => {
    expect(resolveTimeoutMs()).toBe(10_000);
    expect(resolveTimeoutMs(1)).toBe(1);
    expect(resolveTimeoutMs(120_000)).toBe(120_000);
    for (const invalid of [0, -1, Infinity, NaN, 1.5, 120_001]) {
      expect(() => resolveTimeoutMs(invalid)).toThrow(
        expect.objectContaining({ code: 'INVALID_REQUEST' }),
      );
    }
    expect(() => resolveTimeoutMs(0, 'INVALID_CONFIG')).toThrow(
      expect.objectContaining({ code: 'INVALID_CONFIG' }),
    );
  });

  it('rejects an already-aborted caller without scheduling or dispatching', async () => {
    const caller = new AbortController();
    caller.abort();
    const listen = jest.spyOn(caller.signal, 'addEventListener');
    const scope = createRequestScope(1000, caller.signal, 'GET');
    const work = jest.fn(async () => 'unexpected');
    await expect(scope.run(work)).rejects.toMatchObject({ code: 'CANCELLED', method: 'GET' });
    expect(scope.signal.aborted).toBe(true);
    expect(work).not.toHaveBeenCalled();
    expect(listen).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
    scope.close();
  });

  it('shares a single deadline across an initial operation and a hung body', async () => {
    const scope = createRequestScope(1000, undefined, 'GET');
    await expect(scope.run(async () => 'headers')).resolves.toBe('headers');
    await jest.advanceTimersByTimeAsync(400);
    expect(scope.remainingMs()).toBe(600);
    const settled = expect(
      scope.run(() => new Promise<never>(() => undefined)),
    ).rejects.toMatchObject({ code: 'TIMEOUT', method: 'GET' });
    await jest.advanceTimersByTimeAsync(599);
    expect(scope.signal.aborted).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    await settled;
    expect(scope.signal.aborted).toBe(true);
    expect(jest.getTimerCount()).toBe(0);
    scope.close();
  });

  it('preserves either terminal classification when Fetch rejects with the same AbortError', async () => {
    for (const kind of ['TIMEOUT', 'CANCELLED'] as const) {
      const caller = new AbortController();
      const remove = jest.spyOn(caller.signal, 'removeEventListener');
      const scope = createRequestScope(50, caller.signal, 'POST');
      const abortedByTransport = jest.fn();
      const rejection = expect(
        scope.run(
          () =>
            new Promise<never>((_, reject) => {
              const onAbort = () => {
                abortedByTransport();
                reject(
                  Object.assign(new Error('native transport rejected'), { name: 'AbortError' }),
                );
              };
              scope.signal.addEventListener('abort', onAbort, { once: true });
            }),
        ),
      ).rejects.toMatchObject({ code: kind, method: 'POST' });

      if (kind === 'CANCELLED') caller.abort();
      await jest.advanceTimersByTimeAsync(50);
      if (kind === 'TIMEOUT') caller.abort();
      await rejection;

      expect(abortedByTransport).toHaveBeenCalledTimes(1);
      expect(remove).toHaveBeenCalledTimes(1);
      expect(jest.getTimerCount()).toBe(0);
      scope.close();
    }
  });

  it('cleans deadline and caller listener after success without aborting completed work', async () => {
    const caller = new AbortController();
    const add = jest.spyOn(caller.signal, 'addEventListener');
    const remove = jest.spyOn(caller.signal, 'removeEventListener');
    const scope = createRequestScope(100, caller.signal, 'HEAD');
    await expect(scope.run(async () => 42)).resolves.toBe(42);
    scope.close();
    scope.close();

    expect(add).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith('abort', add.mock.calls[0]?.[1]);
    expect(remove).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
    caller.abort();
    expect(scope.signal.aborted).toBe(false);
  });

  it('clears the pending delay immediately after cancellation is observed', async () => {
    const caller = new AbortController();
    const scope = createRequestScope(1000, caller.signal, 'GET');
    const retry = jest.fn();
    const rejection = expect(scope.delay(250).then(retry)).rejects.toMatchObject({
      code: 'CANCELLED',
    });
    expect(jest.getTimerCount()).toBe(2);
    caller.abort();
    await rejection;
    expect(jest.getTimerCount()).toBe(0);
    expect(retry).not.toHaveBeenCalled();
    scope.close();
  });

  it('does not dispatch a new operation if the deadline expired during backoff', async () => {
    const scope = createRequestScope(500, undefined, 'GET');
    const attempt = jest.fn(async () => 'not dispatched');
    const rejection = expect(scope.delay(500).then(() => scope.run(attempt))).rejects.toMatchObject(
      {
        code: 'TIMEOUT',
      },
    );
    await jest.advanceTimersByTimeAsync(500);
    await rejection;
    expect(attempt).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
    scope.close();
  });

  it('gives timeout priority when a caller aborts at the deadline itself', async () => {
    const caller = new AbortController();
    setTimeout(() => caller.abort(), 100);
    const scope = createRequestScope(100, caller.signal, 'GET');
    const rejection = expect(
      scope.run(() => new Promise<never>(() => undefined)),
    ).rejects.toMatchObject({ code: 'TIMEOUT' });
    await jest.advanceTimersByTimeAsync(100);
    await rejection;
    scope.close();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('keeps concurrent request scopes and their timers independent', async () => {
    const caller = new AbortController();
    const first = createRequestScope(1000, caller.signal, 'GET');
    const second = createRequestScope(1000, undefined, 'GET');
    const cancelled = expect(first.delay(500)).rejects.toMatchObject({ code: 'CANCELLED' });
    const completed = expect(second.delay(300)).resolves.toBeUndefined();

    caller.abort();
    await jest.advanceTimersByTimeAsync(300);
    await Promise.all([cancelled, completed]);
    expect(first.signal.aborted).toBe(true);
    expect(second.signal.aborted).toBe(false);
    first.close();
    second.close();
    expect(jest.getTimerCount()).toBe(0);
  });
});

describe('explicit conservative retries', () => {
  it('accepts up to two GET or HEAD retries, with a default of zero', () => {
    expect(resolveRetries('GET')).toBe(0);
    expect(resolveRetries('GET', 2)).toBe(2);
    expect(resolveRetries('HEAD', 1)).toBe(1);
    for (const retries of [-1, 3, 0.5, Infinity, NaN]) {
      expect(() => resolveRetries('GET', retries)).toThrow(
        expect.objectContaining({ code: 'INVALID_REQUEST' }),
      );
    }
  });

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'] as const)('never retries %s', (method) => {
    expect(resolveRetries(method)).toBe(0);
    expect(() => resolveRetries(method, 1)).toThrow(
      expect.objectContaining({ code: 'INVALID_REQUEST' }),
    );
    expect(getRetryDelay(httpStatus(503, method), 0, '1', 5000)).toBeUndefined();
    expect(getRetryDelay(new HttpError('NETWORK', { method }), 0, null, 5000)).toBeUndefined();
  });

  it.each([408, 429, 502, 503, 504])(
    'retries only opt-in read status %s with bounded backoff',
    (status) => {
      expect(getRetryDelay(httpStatus(status), 0, null, 5000)).toBe(250);
      expect(getRetryDelay(httpStatus(status, 'HEAD'), 1, null, 5000)).toBe(500);
      expect(getRetryDelay(httpStatus(status), 2, null, 5000)).toBeUndefined();
    },
  );

  it.each([400, 401, 403, 404, 500, 501, 505])('does not retry status %s', (status) => {
    expect(getRetryDelay(httpStatus(status), 0, '1', 5000)).toBeUndefined();
  });

  it('retries network failures, not cancellation, timeout, invalid request, or decoding', () => {
    expect(getRetryDelay(new HttpError('NETWORK', { method: 'GET' }), 0, null, 5000)).toBe(250);
    for (const code of ['CANCELLED', 'TIMEOUT', 'INVALID_REQUEST', 'INVALID_RESPONSE'] as const) {
      expect(getRetryDelay(new HttpError(code, { method: 'GET' }), 0, null, 5000)).toBeUndefined();
    }
  });

  it('honors valid delta-seconds and does not retry sooner than an over-budget server delay', () => {
    expect(getRetryDelay(httpStatus(429), 0, '2', 3000)).toBe(2000);
    expect(getRetryDelay(httpStatus(503), 1, '5', 6000)).toBe(5000);
    expect(getRetryDelay(httpStatus(503), 1, '6', 7000)).toBeUndefined();
    expect(getRetryDelay(httpStatus(503), 0, '2', 2000)).toBeUndefined();
    expect(getRetryDelay(httpStatus(502), 0, '2', 3000)).toBe(250);
    expect(getRetryDelay(httpStatus(408), 0, null, 250)).toBeUndefined();
  });

  it('accepts official HTTP-date formats and uses backoff for malformed dates or numbers', () => {
    const now = Date.UTC(1994, 10, 6, 8, 49, 36);
    for (const date of [
      'Sun, 06 Nov 1994 08:49:37 GMT',
      'Sunday, 06-Nov-94 08:49:37 GMT',
      'Sun Nov  6 08:49:37 1994',
    ])
      expect(getRetryDelay(httpStatus(429), 0, date, 2000, now)).toBe(1000);
    for (const value of [
      'Tues, 06 Nov 1994 08:49:37 GMT',
      '-1',
      '1.25',
      'junk',
      'Sun, 99 Nov 1994 08:49:37 GMT',
    ]) {
      expect(getRetryDelay(httpStatus(429), 0, value, 2000, now)).toBe(250);
    }
    expect(getRetryDelay(httpStatus(429), 0, '9'.repeat(400), 2000, now)).toBeUndefined();
  });
});
