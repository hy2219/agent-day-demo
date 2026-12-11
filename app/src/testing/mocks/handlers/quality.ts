import { HttpResponse, http } from 'msw';

import { env } from '@/config/env';
import {
  computeQualitySummary,
  isRiskBatch,
} from '@/features/quality/domain/quality-rules';

import { loadCsvBatches } from '../csv-batches';

const pageSize = 20;

const readBatches = async (request: Request) => {
  const batches = await loadCsvBatches();
  const url = new URL(request.url);
  const page = Number(url.searchParams.get('page') ?? 1);
  const threshold = Number(url.searchParams.get('threshold') ?? 4.5);
  const riskOnly = url.searchParams.get('riskOnly') === 'true';
  const matchingBatches = riskOnly
    ? batches.filter((batch) => isRiskBatch(batch.defectRate, threshold))
    : batches;
  const totalPages = Math.ceil(matchingBatches.length / pageSize);
  const start = (page - 1) * pageSize;

  return HttpResponse.json({
    data: matchingBatches.slice(start, start + pageSize),
    meta: {
      page,
      pageSize,
      total: matchingBatches.length,
      totalPages,
    },
  });
};

const readSummary = async ({ request }: { request: Request }) => {
  const batches = await loadCsvBatches();
  const threshold = Number(
    new URL(request.url).searchParams.get('threshold') ?? 4.5,
  );

  return HttpResponse.json(computeQualitySummary(batches, threshold));
};

export const createQualityHandlers = (origin: string) => [
  http.get(`${origin}/api/batches`, ({ request }) => readBatches(request)),
  http.get(`${origin}/api/summary`, readSummary),
];

export const qualityHandlers = [
  ...createQualityHandlers(env.STANDIN_API_URL),
  ...createQualityHandlers('*'),
];
