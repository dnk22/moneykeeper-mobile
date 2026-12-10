import { HttpError } from './http.error';
import type { HttpMethod } from './http.types';

const DEFAULT_TIMEOUT_MS = 10_000;
const MAX_TIMEOUT_MS = 120_000;

type TimeoutErrorCode = 'INVALID_CONFIG' | 'INVALID_REQUEST';
type StopCode = 'CANCELLED' | 'TIMEOUT';

export function resolveTimeoutMs(
  value: number = DEFAULT_TIMEOUT_MS,
  errorCode: TimeoutErrorCode = 'INVALID_REQUEST',
  method?: HttpMethod,
): number {
  if (!Number.isInteger(value) || value < 1 || value > MAX_TIMEOUT_MS) {
    throw new HttpError(errorCode, { method });
  }
  return value;
}

// React Native exposes performance.now at runtime. Some supported test or JS
// hosts do not declare it, so use a bounded timer even with the Date fallback.
function requestClock(): () => number {
  const clock: unknown = Reflect.get(globalThis, 'performance');
  if (typeof clock === 'object' && clock !== null && 'now' in clock) {
    const now = clock.now;
    if (typeof now === 'function') return () => Number(now.call(clock));
  }
  return Date.now;
}

async function invoke<T>(work: () => Promise<T>): Promise<T> {
  return work();
}

export function createRequestScope(
  timeoutMs: number,
  callerSignal: AbortSignal | undefined,
  method: HttpMethod,
) {
  const controller = new AbortController();
  const now = requestClock();
  const deadline = now() + timeoutMs;
  const pending = new Set<(error: HttpError) => void>();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let listening = false;
  let closed = false;
  let stopped: HttpError | undefined;

  function remainingMs(): number {
    return stopped || closed ? 0 : Math.max(0, deadline - now());
  }

  function release() {
    if (timeout !== undefined) {
      clearTimeout(timeout);
      timeout = undefined;
    }
    if (listening) {
      callerSignal?.removeEventListener('abort', onCallerAbort);
      listening = false;
    }
  }

  function stop(code: StopCode) {
    if (stopped || closed) return;
    const error = new HttpError(code, { method });
    stopped = error;
    release();

    // Keep our terminal cause before notifying the transport, since Fetch may
    // reject with the same generic AbortError for a deadline or caller abort.
    try {
      controller.abort();
    } finally {
      for (const reject of pending) reject(error);
      pending.clear();
    }
  }

  function onCallerAbort() {
    stop(remainingMs() === 0 ? 'TIMEOUT' : 'CANCELLED');
  }

  function assertActive() {
    if (stopped) throw stopped;
    if (closed) throw new HttpError('CANCELLED', { method });
    if (remainingMs() === 0) stop('TIMEOUT');
    else if (callerSignal?.aborted) stop('CANCELLED');
    if (stopped) throw stopped;
  }

  if (callerSignal?.aborted) {
    stop('CANCELLED');
  } else {
    if (callerSignal) {
      callerSignal.addEventListener('abort', onCallerAbort);
      listening = true;
    }
    timeout = setTimeout(() => stop('TIMEOUT'), timeoutMs);
  }

  async function run<T>(work: () => Promise<T>): Promise<T> {
    assertActive();
    let rejectStop: ((error: HttpError) => void) | undefined;
    const interrupted = new Promise<never>((_, reject) => {
      rejectStop = reject;
      pending.add(reject);
    });

    try {
      const result = await Promise.race([interrupted, invoke(work)]);
      assertActive();
      return result;
    } catch (error) {
      assertActive();
      throw error;
    } finally {
      if (rejectStop) pending.delete(rejectStop);
    }
  }

  async function delay(ms: number): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await run(
        () =>
          new Promise<void>((resolve) => {
            timer = setTimeout(resolve, ms);
          }),
      );
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  function close() {
    if (pending.size > 0) stop('CANCELLED');
    closed = true;
    release();
  }

  return { signal: controller.signal, assertActive, remainingMs, run, delay, close };
}
