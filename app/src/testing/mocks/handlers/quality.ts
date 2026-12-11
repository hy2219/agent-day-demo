import { HttpResponse, http } from 'msw';

import { env } from '@/config/env';
import { computeQualitySummary } from '@/features/quality/domain/quality-rules';

import { loadCsvBatches } from '../csv-batches';

const pageSize = 20;

const readBatches = async (request: Request) => {
  const batches = await loadCsvBatches();
  const url = new URL(request.url);
  const page = Number(url.searchParams.get('page') ?? 1);
  const totalPages = Math.ceil(batches.length / pageSize);
  const start = (page - 1) * pageSize;

  return HttpResponse.json({
    data: batches.slice(start, start + pageSize),
    meta: {
      page,
      pageSize,
      total: batches.length,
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
