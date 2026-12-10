import type { HttpMethod } from './http.types';

export type HttpErrorCode =
  | 'INVALID_CONFIG'
  | 'INVALID_REQUEST'
  | 'NETWORK'
  | 'TIMEOUT'
  | 'CANCELLED'
  | 'HTTP_STATUS'
  | 'INVALID_RESPONSE';

type HttpErrorContext = {
  method?: HttpMethod;
  status?: number;
  cause?: unknown;
};

const messages: Record<HttpErrorCode, string> = {
  INVALID_CONFIG: 'HTTP client configuration is invalid.',
  INVALID_REQUEST: 'HTTP request is invalid.',
  NETWORK: 'Could not complete the network request.',
  TIMEOUT: 'The HTTP request timed out.',
  CANCELLED: 'The HTTP request was cancelled.',
  HTTP_STATUS: 'The HTTP server rejected the request.',
  INVALID_RESPONSE: 'The HTTP response could not be decoded.',
};

export class HttpError extends Error {
  readonly method?: HttpMethod;
  readonly status?: number;

  constructor(readonly code: HttpErrorCode, { method, status, cause }: HttpErrorContext = {}) {
    super(messages[code], { cause });
    this.name = 'HttpError';
    this.method = method;
    this.status = status;
  }
}

export function normalizeHttpError(
  cause: unknown,
  code: HttpErrorCode,
  context: Omit<HttpErrorContext, 'cause'> = {},
): HttpError {
  return cause instanceof HttpError ? cause : new HttpError(code, { ...context, cause });
}
