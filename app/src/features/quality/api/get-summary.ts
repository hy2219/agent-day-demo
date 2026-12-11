import { queryOptions, useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { api } from '@/lib/api-client';
import { QueryConfig } from '@/lib/react-query';
import { QualitySummary } from '@/types/api';

const defaultThreshold = 4.5;

export const warningThresholdSchema = z.coerce
  .number()
  .min(0)
  .max(100)
  .default(defaultThreshold);

export const getSummary = async (
  threshold = defaultThreshold,
): Promise<QualitySummary> => {
  const validThreshold = warningThresholdSchema.parse(threshold);

  return api.get('/api/summary', { params: { threshold: validThreshold } });
};

export const getSummaryQueryOptions = (threshold = defaultThreshold) =>
  queryOptions({
    queryKey: ['quality-summary', { threshold }],
    queryFn: () => getSummary(threshold),
  });

type UseSummaryOptions = {
  threshold?: number;
  queryConfig?: QueryConfig<typeof getSummaryQueryOptions>;
};

export const useSummary = ({
  threshold = defaultThreshold,
  queryConfig,
}: UseSummaryOptions = {}) =>
  useQuery({
    ...getSummaryQueryOptions(threshold),
    ...queryConfig,
  });
