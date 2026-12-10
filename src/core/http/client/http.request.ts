import { HttpError, normalizeHttpError } from '../shared/http.error';
import type {
  HttpFetchInit,
  HttpMethod,
  HttpQuery,
  HttpRequestOptions,
} from '../shared/http.types';

const HTTPS_BASE = /^https:\/\/(\[[0-9a-f:.]+\]|[a-z0-9.-]+)(?::([1-9][0-9]{0,4}))?(\/[^?#]*)?$/i;
const DNS_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9a-z-]+$/i;
const HEADER_VALUE = /^[\t\x20-\x7e\x80-\xff]*$/;
const JSON_CONTENT_TYPE = /^application\/(?:json|[!#$%&'*+.^_`|~0-9a-z-]+\+json)(?:\s*;|$)/i;
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/;
// Cookie and authentication support require a separately validated native policy.
const BLOCKED_HEADERS = new Set([
  'authorization',
  'proxy-authorization',
  'cookie',
  'cookie2',
  'host',
  'content-length',
  'transfer-encoding',
  '__proto__',
  'constructor',
  'prototype',
]);

type PathErrorCode = 'INVALID_CONFIG' | 'INVALID_REQUEST';

function isIpv4(host: string): boolean {
  const parts = host.split('.');
  return (
    parts.length === 4 &&
    parts.every((part) => /^(?:0|[1-9][0-9]{0,2})$/.test(part) && Number(part) <= 255)
  );
}

function isIpv6(host: string): boolean {
  const address = host.slice(1, -1);
  const sections = address.split('::');
  if (sections.length > 2) return false;

  const parts = sections.flatMap((section) => (section === '' ? [] : section.split(':')));
  let groups = 0;
  for (const [index, part] of parts.entries()) {
    if (index === parts.length - 1 && address.endsWith(part) && isIpv4(part)) groups += 2;
    else if (/^[0-9a-f]{1,4}$/i.test(part)) groups += 1;
    else return false;
  }

  return sections.length === 2 ? groups < 8 : groups === 8;
}

function isHost(host: string): boolean {
  if (host.startsWith('[')) return isIpv6(host);

  const labels = host.split('.');
  // Do not let native parsers reinterpret abbreviated, octal or hex IPv4 spellings.
  if (/^(?:[0-9]+|0x[0-9a-f]*)$/i.test(labels[labels.length - 1] ?? '')) return isIpv4(host);
  return host.length <= 253 && labels.every((label) => DNS_LABEL.test(label));
}

function encodePath(path: string, code: PathErrorCode): string {
  if (
    typeof path !== 'string' ||
    path.startsWith('//') ||
    /[?#\\]/.test(path) ||
    CONTROL.test(path)
  ) {
    throw new HttpError(code);
  }

  const relative = path.startsWith('/') ? path.slice(1) : path;
  if (relative === '') return '';

  const trailingSlash = relative.endsWith('/');
  const segments = (trailingSlash ? relative.slice(0, -1) : relative).split('/');
  try {
    const encoded = segments.map((segment) => {
      const decoded = decodeURIComponent(segment);
      const canonical = decoded.normalize('NFKC');
      const trimmed = canonical.trim();
      // Reject structure-changing components before re-encoding; a percent in
      // decoded input would let a server or proxy interpret another escape.
      if (
        trimmed === '' ||
        trimmed === '.' ||
        trimmed === '..' ||
        /[\/\\%?:#;]/.test(canonical) ||
        CONTROL.test(canonical)
      ) {
        throw new HttpError(code);
      }
      return encodeURIComponent(decoded);
    });
    return encoded.join('/') + (trailingSlash ? '/' : '');
  } catch (cause) {
    if (cause instanceof HttpError) throw cause;
    throw new HttpError(code, { cause });
  }
}

/**
 * React Native's URL class is not a WHATWG parser. Validate this narrow HTTPS
 * subset ourselves rather than relying on background platform URL normalization.
 */
export function validateBaseUrl(baseUrl: string): string {
  if (typeof baseUrl !== 'string' || CONTROL.test(baseUrl)) {
    throw new HttpError('INVALID_CONFIG');
  }
  const match = HTTPS_BASE.exec(baseUrl);
  if (!match) throw new HttpError('INVALID_CONFIG');
  const [, rawHost, port, path = '/'] = match;
  const host = rawHost.toLowerCase();
  if (!isHost(host) || host === 'your-api-url.com' || (port && Number(port) > 65535)) {
    throw new HttpError('INVALID_CONFIG');
  }
  const prefix = encodePath(path, 'INVALID_CONFIG');
  return `https://${host}${port ? `:${port}` : ''}/${prefix}${
    prefix && !prefix.endsWith('/') ? '/' : ''
  }`;
}

function objectEntries(value: unknown, method?: HttpMethod): [string, unknown][] {
  if (typeof value === 'object' && value !== null) {
    const prototype: unknown = Object.getPrototypeOf(value);
    if (prototype === Object.prototype || prototype === null) {
      return Object.entries(value);
    }
  }
  throw new HttpError('INVALID_REQUEST', { method });
}

export function resolveRequestUrl(baseUrl: string, endpoint: string, query?: HttpQuery): string {
  // One leading slash is cosmetic; no endpoint can replace the origin/base path.
  const url = baseUrl + encodePath(endpoint, 'INVALID_REQUEST');
  if (query === undefined) return url;

  try {
    const encoded: string[] = [];
    for (const [key, value] of objectEntries(query)) {
      if (value === undefined) continue;
      if (
        value !== null &&
        typeof value !== 'string' &&
        typeof value !== 'boolean' &&
        !(typeof value === 'number' && Number.isFinite(value))
      ) {
        throw new HttpError('INVALID_REQUEST');
      }
      encoded.push(
        `${encodeURIComponent(key)}=${encodeURIComponent(value === null ? '' : String(value))}`,
      );
    }
    return encoded.length ? `${url}?${encoded.join('&')}` : url;
  } catch (cause) {
    if (cause instanceof HttpError) throw cause;
    throw new HttpError('INVALID_REQUEST', { cause });
  }
}

function normalizeHeaders(
  headers: HttpRequestOptions<unknown>['headers'],
  method: HttpMethod,
): Map<string, string> {
  const normalized = new Map<string, string>();
  if (headers === undefined) return normalized;

  for (const [name, value] of objectEntries(headers, method)) {
    const key = name.toLowerCase();
    if (
      !HEADER_NAME.test(name) ||
      BLOCKED_HEADERS.has(key) ||
      normalized.has(key) ||
      typeof value !== 'string' ||
      !HEADER_VALUE.test(value)
    ) {
      throw new HttpError('INVALID_REQUEST', { method });
    }
    normalized.set(key, value.replace(/^[ \t]+|[ \t]+$/g, ''));
  }
  return normalized;
}

function encodeBody(value: unknown, method: HttpMethod): string {
  const body = JSON.stringify(value, (_key, field: unknown) => {
    // JSON would otherwise silently change invalid amounts to null.
    if (typeof field === 'number' && !Number.isFinite(field)) {
      throw new HttpError('INVALID_REQUEST', { method });
    }
    return field;
  });
  if (body === undefined) throw new HttpError('INVALID_REQUEST', { method });
  return body;
}

export function buildRequestInit(
  method: HttpMethod,
  options: Pick<HttpRequestOptions<unknown>, 'headers' | 'body'>,
): HttpFetchInit {
  try {
    const { headers: suppliedHeaders, body: suppliedBody } = options;
    const headers = normalizeHeaders(suppliedHeaders, method);
    if (!headers.has('accept')) headers.set('accept', 'application/json');

    let body: string | undefined;
    if (suppliedBody !== undefined) {
      if (method === 'GET' || method === 'HEAD') throw new HttpError('INVALID_REQUEST', { method });
      const contentType = headers.get('content-type');
      if (contentType !== undefined && !JSON_CONTENT_TYPE.test(contentType)) {
        throw new HttpError('INVALID_REQUEST', { method });
      }
      if (contentType === undefined) headers.set('content-type', 'application/json');
      body = encodeBody(suppliedBody, method);
    }

    return {
      method,
      headers: Object.fromEntries(headers),
      ...(body === undefined ? {} : { body }),
      credentials: 'omit',
      redirect: 'error',
    };
  } catch (cause) {
    throw normalizeHttpError(cause, 'INVALID_REQUEST', { method });
  }
}
