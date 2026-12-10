export type HttpMethod = 'GET' | 'HEAD' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type HttpQueryValue = string | number | boolean | null | undefined;
export type HttpQuery = Readonly<Record<string, HttpQueryValue>>;

export type HttpRequestOptions<T = unknown> = {
  readonly query?: HttpQuery;
  readonly headers?: Readonly<Record<string, string>>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
  /** Number of additional attempts. Only GET and HEAD may opt in. */
  readonly retries?: number;
  /** Synchronous wire validation or transformation; omitted means unvalidated JSON. */
  readonly decode?: (value: unknown) => T;
};

export type HttpFetchInit = RequestInit & { readonly redirect: 'error' };

export type HttpFetchResponse = {
  readonly status: number;
  readonly headers: { get(name: string): string | null };
  readonly url?: string;
  readonly redirected?: boolean;
  text(): Promise<string>;
};

export type HttpFetch = (url: string, init: HttpFetchInit) => Promise<HttpFetchResponse>;

export type HttpClientConfig = {
  readonly baseUrl: string;
  readonly timeoutMs?: number;
  readonly fetch?: HttpFetch;
};

export type HttpRequest<T = unknown> = HttpRequestOptions<T> & {
  readonly method: HttpMethod;
  readonly path: string;
};

type HttpMethodRequest = <T = unknown>(
  path: string,
  options?: HttpRequestOptions<T>,
) => Promise<T | undefined>;

export type HttpClient = {
  readonly request: <T = unknown>(options: HttpRequest<T>) => Promise<T | undefined>;
  readonly get: HttpMethodRequest;
  readonly head: HttpMethodRequest;
  readonly post: HttpMethodRequest;
  readonly put: HttpMethodRequest;
  readonly patch: HttpMethodRequest;
  readonly delete: HttpMethodRequest;
};
