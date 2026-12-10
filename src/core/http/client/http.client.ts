import { createRequestScope, resolveTimeoutMs } from '../shared/http.abort';
import { HttpError, normalizeHttpError } from '../shared/http.error';
import { getRetryDelay, resolveRetries } from '../shared/http.retry';
import type {
  HttpClient,
  HttpClientConfig,
  HttpFetch,
  HttpFetchResponse,
  HttpMethod,
  HttpRequest,
  HttpRequestOptions,
} from '../shared/http.types';
import { buildRequestInit, resolveRequestUrl, validateBaseUrl } from './http.request';
import { readJsonResponse, readRetryAfter, validateTransportResponse } from './http.response';

const METHODS: readonly HttpMethod[] = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'];
const nativeFetch: HttpFetch = (url, init) => fetch(url, init);

function transportError(cause: unknown, method: HttpMethod): HttpError {
  // A native AbortError outside our own deadline is still terminal. Never
  // classify a cancelled transport as a transient failure eligible for replay.
  const aborted =
    cause !== null && typeof cause === 'object' && 'name' in cause && cause.name === 'AbortError';
  return normalizeHttpError(cause, aborted ? 'CANCELLED' : 'NETWORK', { method });
}

export function createHttpClient(config: HttpClientConfig): HttpClient {
  if (!config || (config.fetch !== undefined && typeof config.fetch !== 'function')) {
    throw new HttpError('INVALID_CONFIG');
  }
  const baseUrl = validateBaseUrl(config.baseUrl);
  const defaultTimeoutMs = resolveTimeoutMs(config.timeoutMs, 'INVALID_CONFIG');
  const dispatch = config.fetch ?? nativeFetch;

  async function request<T = unknown>(options: HttpRequest<T>): Promise<T | undefined> {
    if (!options || !METHODS.includes(options.method)) throw new HttpError('INVALID_REQUEST');
    const { method, path, query, signal, decode } = options;
    if (decode !== undefined && typeof decode !== 'function') {
      throw new HttpError('INVALID_REQUEST', { method });
    }
    const retries = resolveRetries(method, options.retries);
    const timeoutMs =
      options.timeoutMs === undefined
        ? defaultTimeoutMs
        : resolveTimeoutMs(options.timeoutMs, 'INVALID_REQUEST', method);
    const scope = createRequestScope(timeoutMs, signal, method);

    try {
      scope.assertActive();
      const url = resolveRequestUrl(baseUrl, path, query);
      const init = { ...buildRequestInit(method, options), signal: scope.signal };

      function waitToRetry(error: HttpError, attempt: number, retryAfter: string | null = null) {
        scope.assertActive();
        if (attempt >= retries) throw error;
        const delayMs = getRetryDelay(error, attempt, retryAfter, scope.remainingMs());
        if (delayMs === undefined) throw error;
        return scope.delay(delayMs);
      }

      for (let attempt = 0; ; attempt += 1) {
        let response: HttpFetchResponse;
        try {
          response = await scope.run(() => dispatch(url, init));
        } catch (cause) {
          const error = transportError(cause, method);
          await waitToRetry(error, attempt);
          continue;
        }

        scope.assertActive();
        validateTransportResponse(response, url, method);
        const status = response.status;
        if (status >= 200 && status < 300) {
          // Decode failures stay outside the transport retry catch.
          return await scope.run(() => readJsonResponse(response, method, decode));
        }

        const error = new HttpError('HTTP_STATUS', { method, status });
        const retryAfter =
          attempt < retries && (status === 429 || status === 503)
            ? readRetryAfter(response, method)
            : null;
        await waitToRetry(error, attempt, retryAfter);
      }
    } finally {
      scope.close();
    }
  }

  function forMethod(method: HttpMethod) {
    return <T = unknown>(path: string, options?: HttpRequestOptions<T>) =>
      request({ ...options, method, path });
  }

  return {
    request,
    get: forMethod('GET'),
    head: forMethod('HEAD'),
    post: forMethod('POST'),
    put: forMethod('PUT'),
    patch: forMethod('PATCH'),
    delete: forMethod('DELETE'),
  };
}
