import { createHttpClient } from '../client/http.client';
import { HttpError } from '../shared/http.error';
import type { HttpFetch, HttpFetchResponse } from '../shared/http.types';

const baseUrl = 'https://api.example.test/v1/';

function reply(status = 200, body = '', retryAfter: string | null = null): HttpFetchResponse {
  return {
    status,
    headers: { get: jest.fn(() => retryAfter) },
    text: jest.fn(async () => body),
  };
}

function setup(response = reply(200, '{"value":1}')) {
  const transport = jest.fn<ReturnType<HttpFetch>, Parameters<HttpFetch>>();
  transport.mockResolvedValue(response);
  return { client: createHttpClient({ baseUrl, fetch: transport }), transport };
}

afterEach(() => jest.useRealTimers());

it('creates isolated clients without dispatching until an explicit request', async () => {
  const a = setup();
  const b = setup();
  expect(a.transport).not.toHaveBeenCalled();
  expect(b.transport).not.toHaveBeenCalled();
  await expect(a.client.get('items')).resolves.toEqual({ value: 1 });
  expect(a.transport).toHaveBeenCalledTimes(1);
  expect(b.transport).not.toHaveBeenCalled();
});

it('uses global Fetch lazily when no transport is supplied', async () => {
  const original = globalThis.fetch;
  const candidate = jest.fn(async () => new Response('{"ok":true}'));
  const client = createHttpClient({ baseUrl });
  try {
    globalThis.fetch = candidate;
    expect(candidate).not.toHaveBeenCalled();
    await expect(client.get('items')).resolves.toEqual({ ok: true });
  } finally {
    globalThis.fetch = original;
  }
});

it('sends encoded JSON once with omit credentials, reject redirects and an actual abort signal', async () => {
  const { client, transport } = setup(reply(201, '{"data":{"id":7}}'));
  await expect(
    client.post('items', { body: { amount: 3 }, query: { label: 'ăn & uống' } }),
  ).resolves.toEqual({ data: { id: 7 } });
  expect(transport).toHaveBeenCalledTimes(1);
  const [url, init] = transport.mock.calls[0];
  expect(url).toBe('https://api.example.test/v1/items?label=%C4%83n%20%26%20u%E1%BB%91ng');
  expect(init).toMatchObject({
    method: 'POST',
    body: '{"amount":3}',
    credentials: 'omit',
    redirect: 'error',
    signal: expect.any(AbortSignal),
  });
});

it('rejects invalid input before dispatch', async () => {
  const { client, transport } = setup();
  expect(() => createHttpClient({ baseUrl: 'http://api.example.test' })).toThrow(HttpError);
  await expect(client.get('items', { timeoutMs: Infinity })).rejects.toMatchObject({
    code: 'INVALID_REQUEST',
  });
  await expect(client.get('../other')).rejects.toMatchObject({ code: 'INVALID_REQUEST' });
  expect(transport).not.toHaveBeenCalled();
});

it.each([401, 403])(
  'returns %i as a terminal scoped HTTP error, without reading or leaking a backend message',
  async (status) => {
    const response = reply(status, '{"message":"fixture-private-server-body"}');
    const { client, transport } = setup(response);
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      await expect(client.get('private-route', { retries: 2 })).rejects.toMatchObject({
        name: 'HttpError',
        code: 'HTTP_STATUS',
        method: 'GET',
        status,
        message: 'The HTTP server rejected the request.',
      });
      expect(response.text).not.toHaveBeenCalled();
      expect(transport).toHaveBeenCalledTimes(1);
      expect(transport.mock.calls[0][1].credentials).toBe('omit');
      expect(log).not.toHaveBeenCalled();
    } finally {
      log.mockRestore();
    }
  },
);

it.each([204, 205])('treats status %i as bodyless', async (status) => {
  const response = reply(status, 'not JSON');
  const { client } = setup(response);
  await expect(client.get('items')).resolves.toBeUndefined();
  expect(response.text).not.toHaveBeenCalled();
});

it('returns no value for HEAD and legitimate empty JSON responses', async () => {
  const response = reply(200, '');
  const { client } = setup(response);
  await expect(client.head('items')).resolves.toBeUndefined();
  expect(response.text).not.toHaveBeenCalled();
  await expect(client.get('items')).resolves.toBeUndefined();
  expect(response.text).toHaveBeenCalledTimes(1);
});

it('hands unknown JSON to the supplied decoder without unwrapping it', async () => {
  const { client } = setup(reply(200, 'false'));
  const decode = jest.fn((raw: unknown) => ({ flag: raw === false }));
  await expect(client.get('items', { decode })).resolves.toEqual({ flag: true });
  expect(decode).toHaveBeenCalledWith(false);
});

it('never retries malformed JSON, body read failures or a caller decoder error', async () => {
  const readFailure = reply();
  jest.mocked(readFailure.text).mockRejectedValue(new Error('fixture-body-read-failure'));
  const { client, transport } = setup(reply(200, 'not JSON'));
  await expect(client.get('items', { retries: 2 })).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
    status: 200,
  });
  transport.mockResolvedValueOnce(readFailure).mockResolvedValueOnce(reply(200, '1'));
  await expect(client.get('items', { retries: 2 })).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
  });
  const cause = new HttpError('NETWORK');
  await expect(
    client.get('items', {
      retries: 2,
      decode: () => {
        throw cause;
      },
    }),
  ).rejects.toMatchObject({ code: 'INVALID_RESPONSE', cause });
  expect(transport).toHaveBeenCalledTimes(3);
});

it('rejects a transport-reported redirect without using its body', async () => {
  const response = { ...reply(200, '{}'), url: 'https://other.example.test/items' };
  const { client, transport } = setup(response);
  await expect(client.get('items', { retries: 2 })).rejects.toMatchObject({
    code: 'INVALID_RESPONSE',
    status: 200,
  });
  expect(transport).toHaveBeenCalledTimes(1);
  expect(response.text).not.toHaveBeenCalled();
});

it('returns one network HttpError with original cause when no retry is requested', async () => {
  const { client, transport } = setup();
  const cause = new TypeError('fixture transport');
  transport.mockRejectedValue(cause);
  await expect(client.get('items')).rejects.toMatchObject({ code: 'NETWORK', cause });
  expect(transport).toHaveBeenCalledTimes(1);
});

it.each(['POST', 'PUT', 'PATCH', 'DELETE'] as const)(
  'never automatically repeats a %s even for a retryable status',
  async (method) => {
    const { client, transport } = setup(reply(503));
    await expect(
      client.request({ method, path: 'items', body: { count: 1 } }),
    ).rejects.toMatchObject({
      code: 'HTTP_STATUS',
      status: 503,
    });
    await expect(client.request({ method, path: 'items', retries: 1 })).rejects.toMatchObject({
      code: 'INVALID_REQUEST',
    });
    expect(transport).toHaveBeenCalledTimes(1);
  },
);

it('retries an opted-in read after a valid Retry-After within the same deadline', async () => {
  jest.useFakeTimers();
  const { client, transport } = setup();
  transport.mockResolvedValueOnce(reply(429, '', '1'));
  const pending = client.get('items', { retries: 2, timeoutMs: 2_000 });
  await jest.advanceTimersByTimeAsync(999);
  expect(transport).toHaveBeenCalledTimes(1);
  await jest.advanceTimersByTimeAsync(1);
  await expect(pending).resolves.toEqual({ value: 1 });
  expect(transport).toHaveBeenCalledTimes(2);
  expect(transport.mock.calls[0][1].signal).toBe(transport.mock.calls[1][1].signal);
  expect(jest.getTimerCount()).toBe(0);
});

it('does not retry earlier than a valid Retry-After outside the total deadline', async () => {
  jest.useFakeTimers();
  const { client, transport } = setup(reply(503, '', '10'));
  await expect(client.head('items', { retries: 2, timeoutMs: 1_000 })).rejects.toMatchObject({
    code: 'HTTP_STATUS',
    status: 503,
  });
  expect(transport).toHaveBeenCalledTimes(1);
  expect(jest.getTimerCount()).toBe(0);
});

it('does not dispatch when the caller is already aborted', async () => {
  const { client, transport } = setup();
  const controller = new AbortController();
  controller.abort();
  await expect(client.get('items', { signal: controller.signal })).rejects.toMatchObject({
    code: 'CANCELLED',
  });
  expect(transport).not.toHaveBeenCalled();
});

it('aborts a hanging response body at the remaining total deadline', async () => {
  jest.useFakeTimers();
  const body = reply();
  jest.mocked(body.text).mockImplementation(() => new Promise(() => undefined));
  const { client, transport } = setup();
  transport.mockImplementation(
    () =>
      new Promise((resolve) => {
        setTimeout(() => resolve(body), 80);
      }),
  );
  const pending = client.get('items', { retries: 2, timeoutMs: 100 });
  const result = expect(pending).rejects.toMatchObject({ code: 'TIMEOUT' });
  await jest.advanceTimersByTimeAsync(80);
  expect(body.text).toHaveBeenCalledTimes(1);
  expect(transport.mock.calls[0][1].signal?.aborted).toBe(false);
  await jest.advanceTimersByTimeAsync(20);
  await result;
  expect(transport.mock.calls[0][1].signal?.aborted).toBe(true);
  expect(transport).toHaveBeenCalledTimes(1);
  expect(jest.getTimerCount()).toBe(0);
});

it('cancels backoff without replaying the request', async () => {
  jest.useFakeTimers();
  const { client, transport } = setup(reply(503));
  const controller = new AbortController();
  const pending = client.get('items', { retries: 2, signal: controller.signal });
  const result = expect(pending).rejects.toMatchObject({ code: 'CANCELLED' });
  await jest.advanceTimersByTimeAsync(20);
  controller.abort();
  await result;
  await jest.advanceTimersByTimeAsync(10_000);
  expect(transport).toHaveBeenCalledTimes(1);
  expect(transport.mock.calls[0][1].signal?.aborted).toBe(true);
  expect(jest.getTimerCount()).toBe(0);
});

it('keeps concurrent fetches independent when a caller aborts uncooperative work', async () => {
  jest.useFakeTimers();
  const { client, transport } = setup();
  transport.mockImplementationOnce(() => new Promise(() => undefined));
  const controller = new AbortController();
  const affected = client.get('first', { signal: controller.signal });
  const other = client.get('second');
  const result = expect(affected).rejects.toMatchObject({ code: 'CANCELLED' });
  controller.abort();
  await result;
  await expect(other).resolves.toEqual({ value: 1 });
  expect(transport.mock.calls[0][1].signal?.aborted).toBe(true);
  expect(transport.mock.calls[1][1].signal?.aborted).toBe(false);
  expect(jest.getTimerCount()).toBe(0);
});

it('does not retry a transport AbortError that was not caused by the deadline', async () => {
  const { client, transport } = setup();
  const cause = new Error('fixture abort');
  cause.name = 'AbortError';
  transport.mockRejectedValue(cause);
  await expect(client.get('items', { retries: 2 })).rejects.toMatchObject({
    code: 'CANCELLED',
    cause,
  });
  expect(transport).toHaveBeenCalledTimes(1);
});

it('makes at most two additional opted-in GET attempts on network failure', async () => {
  jest.useFakeTimers();
  const { client, transport } = setup();
  transport.mockRejectedValue(new TypeError('synthetic disconnected transport'));
  const pending = client.get('items', { retries: 2 });
  const result = expect(pending).rejects.toMatchObject({ code: 'NETWORK' });
  await jest.advanceTimersByTimeAsync(249);
  expect(transport).toHaveBeenCalledTimes(1);
  await jest.advanceTimersByTimeAsync(1);
  expect(transport).toHaveBeenCalledTimes(2);
  await jest.advanceTimersByTimeAsync(500);
  await result;
  expect(transport).toHaveBeenCalledTimes(3);
  expect(jest.getTimerCount()).toBe(0);
});
