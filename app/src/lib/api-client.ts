import { env } from '@/config/env';

type RequestOptions = Readonly<{
  params?: Record<string, string | number | undefined>;
  server?: boolean;
  body?: unknown;
  method?: 'GET' | 'POST' | 'PATCH';
}>;

const browserTimeout = 10_000;
const upstreamTimeout = 1_000;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly responseBody: unknown,
  ) {
    super('Upstream request failed');
    this.name = 'ApiError';
  }
}

const createUrl = (
  path: string,
  params: RequestOptions['params'],
  server = false,
): string => {
  const baseUrl =
    server || typeof window === 'undefined' ? env.STANDIN_API_URL : '';
  const url = new URL(`${baseUrl}${path}`, baseUrl || window.location.origin);

  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined) {
      url.searchParams.set(key, String(value));
    }
  }

  return baseUrl ? url.toString() : `${url.pathname}${url.search}`;
};

const request = async <T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> => {
  const response = await fetch(
    createUrl(path, options.params, options.server),
    {
      cache: 'no-store',
      headers: {
        ...(options.body === undefined
          ? {}
          : { 'Content-Type': 'application/json' }),
      },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
      method: options.method ?? 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(
        options.server || typeof window === 'undefined'
          ? upstreamTimeout
          : browserTimeout,
      ),
    },
  );

  if (!response.ok) {
    let responseBody: unknown;

    try {
      responseBody = await response.json();
    } catch {
      responseBody = null;
    }

    throw new ApiError(response.status, responseBody);
  }

  return response.json() as Promise<T>;
};

export const api = {
  get: request,
  post: <T>(
    path: string,
    body: unknown,
    options: Omit<RequestOptions, 'body' | 'method'> = {},
  ) => request<T>(path, { ...options, body, method: 'POST' }),
  patch: <T>(
    path: string,
    body: unknown,
    options: Omit<RequestOptions, 'body' | 'method'> = {},
  ) => request<T>(path, { ...options, body, method: 'PATCH' }),
};
