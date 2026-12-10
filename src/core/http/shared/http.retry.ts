import { HttpError } from './http.error';
import type { HttpMethod } from './http.types';

const RETRYABLE_STATUS = new Set([408, 429, 502, 503, 504]);
const MAX_RETRIES = 2;
const BASE_BACKOFF_MS = 250;
const MAX_RETRY_AFTER_MS = 5_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function isRead(method: HttpMethod | undefined): boolean {
  return method === 'GET' || method === 'HEAD';
}

export function resolveRetries(method: HttpMethod, retries: number = 0): number {
  if (
    !Number.isInteger(retries) ||
    retries < 0 ||
    retries > MAX_RETRIES ||
    (retries > 0 && !isRead(method))
  ) {
    throw new HttpError('INVALID_REQUEST', { method });
  }
  return retries;
}

// HTTP-date allows the canonical form and two obsolete formats. Parse known
// grammars, then check the date rather than relying on permissive Date.parse.
function parseHttpDate(value: string, now: number): number | undefined {
  const imf = /^(\w{3}), (\d{2}) (\w{3}) (\d{4}) (\d{2}):(\d{2}):(\d{2}) GMT$/.exec(value);
  const rfc850 =
    /^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday), (\d{2})-(\w{3})-(\d{2}) (\d{2}):(\d{2}):(\d{2}) GMT$/.exec(
      value,
    );
  const asctime = /^(\w{3}) (\w{3}) ( [1-9]|\d{2}) (\d{2}):(\d{2}):(\d{2}) (\d{4})$/.exec(value);

  let parts: string[];
  if (imf) parts = imf.slice(1);
  else if (rfc850) parts = rfc850.slice(1);
  else if (asctime) {
    const [, weekday, month, date, h, m, s, year] = asctime;
    parts = [weekday, date, month, year, h, m, s];
  } else return undefined;

  const [weekday, date, month, year, hour, minute, second] = parts;
  const monthNumber = MONTHS.indexOf(month);
  if (monthNumber < 0) return undefined;
  let fullYear = Number(year);
  if (rfc850) {
    fullYear += Math.trunc(new Date(now).getUTCFullYear() / 100) * 100;
    const fiftyYearsAhead = new Date(now);
    fiftyYearsAhead.setUTCFullYear(fiftyYearsAhead.getUTCFullYear() + 50);
    if (
      Date.UTC(fullYear, monthNumber, Number(date), Number(hour), Number(minute), Number(second)) >
      fiftyYearsAhead.getTime()
    ) {
      fullYear -= 100;
    }
  }

  const timestamp = Date.UTC(
    fullYear,
    monthNumber,
    Number(date),
    Number(hour),
    Number(minute),
    Number(second),
  );
  const parsed = new Date(timestamp);
  if (
    parsed.getUTCFullYear() !== fullYear ||
    parsed.getUTCMonth() !== monthNumber ||
    parsed.getUTCDate() !== Number(date) ||
    parsed.getUTCHours() !== Number(hour) ||
    parsed.getUTCMinutes() !== Number(minute) ||
    parsed.getUTCSeconds() !== Number(second) ||
    WEEKDAYS[parsed.getUTCDay()] !== weekday.slice(0, 3)
  )
    return undefined;
  return timestamp;
}

function parseRetryAfter(value: string | null, now: number): number | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  if (/^\d+$/.test(trimmed)) return Number(trimmed) * 1_000;
  const timestamp = parseHttpDate(trimmed, now);
  return timestamp === undefined ? undefined : Math.max(0, timestamp - now);
}

export function getRetryDelay(
  error: HttpError,
  failureIndex: number,
  retryAfter: string | null,
  remainingMs: number,
  now: number = Date.now(),
): number | undefined {
  if (
    !isRead(error.method) ||
    !Number.isInteger(failureIndex) ||
    failureIndex < 0 ||
    failureIndex >= MAX_RETRIES
  )
    return undefined;
  if (
    error.code !== 'NETWORK' &&
    (error.code !== 'HTTP_STATUS' ||
      error.status === undefined ||
      !RETRYABLE_STATUS.has(error.status))
  )
    return undefined;

  const backoff = BASE_BACKOFF_MS * 2 ** failureIndex;
  const serverDelay =
    error.code === 'HTTP_STATUS' && (error.status === 429 || error.status === 503)
      ? parseRetryAfter(retryAfter, now)
      : undefined;
  // A valid value beyond the cap or request budget is terminal. Do not turn
  // the cap into a retry earlier than the server requested.
  if (serverDelay !== undefined && serverDelay > MAX_RETRY_AFTER_MS) return undefined;
  const delay = Math.max(backoff, serverDelay ?? 0);
  return delay < remainingMs ? delay : undefined;
}
