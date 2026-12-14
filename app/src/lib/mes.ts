import { z } from 'zod';

import { getEnv } from '@/config/env';

export const batchIdPattern = /^PQ-(?:\d{4}|[1-9]\d{4,9})$/;
const batch = z.object({
  batchId: z.string().regex(batchIdPattern),
  defectRate: z.number(),
  qualityScore: z.number(),
  defectStatus: z.union([z.literal(0), z.literal(1)]),
});
const summary = z.object({
  totalBatches: z.int().nonnegative(),
  riskBatches: z.int().nonnegative(),
  averageDefectRate: z.number().nullable(),
  averageQualityScore: z.number().nullable(),
});
const batchPage = z.object({
  items: z.array(batch).max(20),
  total: z.int().nonnegative(),
  page: z.int().positive(),
  pageSize: z.literal(20),
});

export type BatchPage = z.infer<typeof batchPage>;
export type QualitySummary = z.infer<typeof summary>;
export type RiskFilter = 'all' | 'only';

async function readMes<T>(path: string, schema: z.ZodType<T>, allowMissing: boolean): Promise<T | null> {
  const response = await fetch(new URL(path, getEnv().API_BASE_URL), {
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  });
  if (allowMissing && response.status === 404) return null;
  if (!response.ok) throw new Error(`MES ${response.status}: ${path}`);
  return schema.parse(await response.json());
}

export const getSummary = () => readMes('/batches/summary', summary, false);
export const getBatches = (risk: RiskFilter, page: number) =>
  readMes(`/batches?${new URLSearchParams({ risk, page: String(page) })}`, batchPage, false);
export const getBatch = (id: string) => readMes(`/batches/${encodeURIComponent(id)}`, batch, true);
