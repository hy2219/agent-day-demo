import { env } from '@/config/env';

type RequestOptions = Readonly<{
  params?: Record<string, string | number | undefined>;
}>;

const browserTimeout = 10_000;
const upstreamTimeout = 1_000;

const createUrl = (
  path: string,
  params: RequestOptions['params'],
): string => {
  const baseUrl = typeof window === 'undefined' ? env.STANDIN_API_URL : '';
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
  const response = await fetch(createUrl(path, options.params), {
    cache: 'no-store',
    method: 'GET',
    redirect: 'error',
    signal: AbortSignal.timeout(
      typeof window === 'undefined' ? upstreamTimeout : browserTimeout,
    ),
  });

  if (!response.ok) {
    throw new Error('배치 품질 정보를 불러오지 못했습니다.');
  }

  return response.json() as Promise<T>;
};

export const api = {
  get: request,
};
