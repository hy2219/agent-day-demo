import { queryOptions, useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { api } from '@/lib/api-client';
import { QueryConfig } from '@/lib/react-query';
import { BatchListResponse } from '@/types/api';

import { warningThresholdSchema } from './get-summary';

export const getBatchesInputSchema = z.object({
  page: z.number().int().positive().default(1),
  threshold: warningThresholdSchema,
});

export type GetBatchesInput = z.infer<typeof getBatchesInputSchema>;

export const getBatches = async (
  input: GetBatchesInput,
): Promise<BatchListResponse> => {
  const { page, threshold } = getBatchesInputSchema.parse(input);

  return api.get('/api/batches', { params: { page, threshold } });
};

export const getBatchesQueryOptions = (
  input: GetBatchesInput = { page: 1, threshold: 4.5 },
) =>
  queryOptions({
    queryKey: ['batches', getBatchesInputSchema.parse(input)],
    queryFn: () => getBatches(input),
  });

type UseBatchesOptions = {
  input?: GetBatchesInput;
  queryConfig?: QueryConfig<typeof getBatchesQueryOptions>;
};

export const useBatches = ({
  input = { page: 1, threshold: 4.5 },
  queryConfig,
}: UseBatchesOptions = {}) =>
  useQuery({
    ...getBatchesQueryOptions(input),
    ...queryConfig,
  });
