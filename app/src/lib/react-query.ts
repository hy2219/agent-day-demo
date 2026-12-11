import { DefaultOptions, UseMutationOptions } from '@tanstack/react-query';

export const queryConfig = {
  queries: {
    refetchOnWindowFocus: false,
    retry: false,
    staleTime: 60_000,
  },
} satisfies DefaultOptions;

export type QueryConfig<T extends (...args: never[]) => unknown> = Omit<
  ReturnType<T>,
  'queryFn' | 'queryKey'
>;

export type MutationConfig<
  MutationFn extends (...args: never[]) => Promise<unknown>,
> = UseMutationOptions<
  Awaited<ReturnType<MutationFn>>,
  Error,
  Parameters<MutationFn>[0]
>;
