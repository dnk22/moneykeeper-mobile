import { buildRequestInit, resolveRequestUrl, validateBaseUrl } from '../client/http.request';
import type { HttpQuery } from '../shared/http.types';

const BASE_URL = validateBaseUrl('https://fixture.test/api/v1');
const invalidConfig = expect.objectContaining({ name: 'HttpError', code: 'INVALID_CONFIG' });
const invalidRequest = expect.objectContaining({ name: 'HttpError', code: 'INVALID_REQUEST' });

describe('HTTPS base configuration', () => {
  it.each([
    ['HTTPS://FIXTURE.test', 'https://fixture.test/'],
    ['https://fixture.test/base', 'https://fixture.test/base/'],
    ['https://fixture.test/base/', 'https://fixture.test/base/'],
    ['https://fixture.test:8443/base', 'https://fixture.test:8443/base/'],
    ['https://fixture.test/records%20and%20notes', 'https://fixture.test/records%20and%20notes/'],
    ['https://192.0.2.10/test', 'https://192.0.2.10/test/'],
    ['https://[2001:DB8::1]:8443/test', 'https://[2001:db8::1]:8443/test/'],
  ])('validates and normalizes %s', (input, expected) => {
    expect(validateBaseUrl(input)).toBe(expected);
  });

  it.each([
    '',
    'http://fixture.test/',
    '//fixture.test/',
    'https://',
    'https://your-api-url.com',
    'https://fixture.test?',
    'https://fixture.test#',
    'https://user:placeholder@fixture.test/api',
    'https://fixture.test:65536/',
    'https://fixture.test:0/',
    'https://fixture.test:080/',
    'https://fixture..test/',
    'https://192.0.02.10/',
    'https://192.0.2/',
    'https://[2001:::1]/',
    'https://fixture.test/../api',
    'https://fixture.test/api/%2e%2e',
    'https://fixture.test/api/%252e%252e',
    'https://fixture.test/api//transactions',
    'https://fixture.test/api\\transactions',
    'https://fixture.test/\n',
  ])('rejects invalid or ambiguous base configuration: %s', (base) => {
    expect(() => validateBaseUrl(base)).toThrow(invalidConfig);
  });
});

describe('URL containment and query encoding', () => {
  it('keeps absolute-looking delimiters inside encoded query values and preserves the base path', () => {
    expect(
      resolveRequestUrl(BASE_URL, '/sổ ghi/', {
        'tag key': 'income & cost?#+',
        empty: null,
        skipped: undefined,
        selected: false,
        count: 0,
      }),
    ).toBe(
      'https://fixture.test/api/v1/s%E1%BB%95%20ghi/?tag%20key=income%20%26%20cost%3F%23%2B&empty=&selected=false&count=0',
    );
    expect(resolveRequestUrl(BASE_URL, '/', { skipped: undefined })).toBe(BASE_URL);
    expect(resolveRequestUrl(BASE_URL, 'entries/receipt%20note')).toBe(
      'https://fixture.test/api/v1/entries/receipt%20note',
    );
  });

  it.each([
    'https://elsewhere.test/fixture',
    '//elsewhere.test/fixture',
    '../outside',
    './entries',
    '/entries/../outside',
    '/entries/.%2e/outside',
    '/%2e%2e/outside',
    '/%252e%252e/outside',
    '/%2fentry',
    '/%252fentry',
    '/%5centry',
    '/%255centry',
    '/entries\\item',
    '/entries//item',
    '/entries?unused=1',
    '/entries#fragment',
    '/entries/%3farg',
    '/entries/%23fragment',
    '/entries/%0a',
    '/entries/..;param',
    '/entries/..%3bparam',
    '/entries/．．',
    '/entries/／item',
    '/entries/%',
    '/entries/%E0%A4',
  ])('rejects a path that cannot be represented unambiguously: %s', (path) => {
    expect(() => resolveRequestUrl(BASE_URL, path)).toThrow(invalidRequest);
  });

  it.each([NaN, Infinity, -Infinity, ['tag'], { structured: 'value' }].map((value) => [value]))(
    'rejects unsupported query value %j at runtime',
    (value) => {
      // Test untyped callers, not an expansion of the published query contract.
      expect(() => resolveRequestUrl(BASE_URL, 'entries', { value } as HttpQuery)).toThrow(
        invalidRequest,
      );
    },
  );
});

describe('request headers and body', () => {
  it('sets credential-free defaults and never gives a read a body', () => {
    expect(buildRequestInit('GET', {})).toEqual({
      method: 'GET',
      headers: { accept: 'application/json' },
      credentials: 'omit',
      redirect: 'error',
    });
    expect(() => buildRequestInit('GET', { body: null })).toThrow(invalidRequest);
    expect(() => buildRequestInit('HEAD', { body: false })).toThrow(invalidRequest);
  });

  it('serializes JSON and normalizes header names without duplicating JSON content-type', () => {
    const headers = { 'CONTENT-TYPE': '  application/fixture+json  ', 'X-Note': ' synthetic ' };
    expect(buildRequestInit('PATCH', { body: { amount: 0, flagged: false }, headers })).toEqual({
      method: 'PATCH',
      body: '{"amount":0,"flagged":false}',
      headers: {
        'content-type': 'application/fixture+json',
        'x-note': 'synthetic',
        accept: 'application/json',
      },
      credentials: 'omit',
      redirect: 'error',
    });
    expect(headers['X-Note']).toBe(' synthetic ');
    expect(buildRequestInit('POST', { body: null })).toMatchObject({
      body: 'null',
      headers: { 'content-type': 'application/json' },
    });
  });

  it.each<Readonly<Record<string, string>>>([
    { Authorization: 'synthetic' },
    { Cookie: 'synthetic' },
    { 'Proxy-Authorization': 'synthetic' },
    { Host: 'elsewhere.test' },
    { 'Content-Length': '3' },
    { 'X-Test': 'fixture\r\ninjected' },
    { 'invalid header': 'fixture' },
    { 'X-Broken\n': 'fixture' },
    { Accept: 'application/json', ACCEPT: 'text/plain' },
  ])('rejects ambiguous or credential-bearing headers', (headers) => {
    expect(() => buildRequestInit('POST', { headers })).toThrow(invalidRequest);
  });

  it('rejects invalid body encoding with safe scoped context', () => {
    expect(() => buildRequestInit('POST', { body: { amount: Infinity } })).toThrow(
      expect.objectContaining({ code: 'INVALID_REQUEST', method: 'POST' }),
    );
    expect(() =>
      buildRequestInit('POST', { headers: { 'Content-Type': 'text/plain' }, body: 'note' }),
    ).toThrow(invalidRequest);

    const circular: { nested?: unknown } = {};
    circular.nested = circular;
    expect(() => buildRequestInit('POST', { body: circular })).toThrow(invalidRequest);
    expect(() => buildRequestInit('POST', { body: () => undefined })).toThrow(invalidRequest);
  });
});
