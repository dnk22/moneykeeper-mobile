import { HttpError, normalizeHttpError } from '../shared/http.error';
import type { HttpFetchResponse, HttpMethod } from '../shared/http.types';

export function validateTransportResponse(
  response: HttpFetchResponse,
  requestedUrl: string,
  method: HttpMethod,
): void {
  if (
    !response ||
    !Number.isInteger(response.status) ||
    response.status < 100 ||
    response.status > 599
  ) {
    throw new HttpError('INVALID_RESPONSE', { method });
  }

  // RN's Fetch polyfill may not enforce redirect:'error'. If the transport
  // reports a changed URL, do not consume the response or retry it.
  if (response.redirected || (response.url && response.url !== requestedUrl)) {
    throw new HttpError('INVALID_RESPONSE', { method, status: response.status });
  }
}

export function readRetryAfter(response: HttpFetchResponse, method: HttpMethod): string | null {
  try {
    return response.headers.get('Retry-After');
  } catch (cause) {
    throw normalizeHttpError(cause, 'INVALID_RESPONSE', { method, status: response.status });
  }
}

export async function readJsonResponse<T>(
  response: HttpFetchResponse,
  method: HttpMethod,
  decode?: (value: unknown) => T,
): Promise<T | undefined> {
  if (method === 'HEAD' || response.status === 204 || response.status === 205) return undefined;

  try {
    const text = await response.text();
    if (text.trim() === '') return undefined;
    const value: unknown = JSON.parse(text);
    // A generic type is a caller assertion, not runtime validation.
    return decode ? decode(value) : (value as T);
  } catch (cause) {
    throw new HttpError('INVALID_RESPONSE', { method, status: response.status, cause });
  }
}
