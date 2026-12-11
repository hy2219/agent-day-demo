import { HttpResponse, delay, http } from 'msw';

import { env } from '@/config/env';
import {
  computeQualitySummary,
  isRiskBatch,
} from '@/features/quality/domain/quality-rules';

import { loadCsvBatches } from '../csv-batches';
import { readActionItem } from '../action-items-store';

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

  const matchingPage = matchingBatches.slice(start, start + pageSize);
  const actionItems = await Promise.all(
    matchingPage.map(({ id }) => readActionItem(id)),
  );

  return HttpResponse.json({
    data: matchingPage.map((batch, index) => ({
        ...batch,
        actionItem: actionItems[index],
      })),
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

type QualityReadFailureScenario = Readonly<{
  shouldFailSummary?: (request: Request, attempt: number) => boolean;
  shouldFailBatches?: (request: Request, attempt: number) => boolean;
  summaryDelay?: (
    request: Request,
    attempt: number,
  ) => number | Promise<void>;
  batchDelay?: (
    request: Request,
    attempt: number,
  ) => number | Promise<void>;
  requestDelay?: number;
}>;

export const createQualityReadFailureScenario = ({
  shouldFailSummary,
  shouldFailBatches,
  summaryDelay,
  batchDelay,
  requestDelay = 0,
}: QualityReadFailureScenario) => {
  const summaryRequestCounts = new Map<string, number>();
  const batchRequestCounts = new Map<string, number>();
  const incrementRequestCount = (
    counts: Map<string, number>,
    request: Request,
  ) => {
    const key = request.url;
    const attempt = (counts.get(key) ?? 0) + 1;

    counts.set(key, attempt);

    return attempt;
  };
  const unavailable = () =>
    HttpResponse.json(
      { message: '배치 품질 정보를 불러오지 못했습니다.' },
      { status: 500 },
    );
  const waitForReadDelay = async (readDelay: number | Promise<void>) => {
    if (typeof readDelay === 'number') {
      await delay(readDelay);
      return;
    }

    await readDelay;
  };

  return {
    handlers: [
      http.get('*/api/summary', async ({ request }) => {
        const attempt = incrementRequestCount(
          summaryRequestCounts,
          request,
        );
        await waitForReadDelay(
          summaryDelay?.(request, attempt) ?? requestDelay,
        );

        return shouldFailSummary?.(request, attempt)
          ? unavailable()
          : readSummary({ request });
      }),
      http.get('*/api/batches', async ({ request }) => {
        const attempt = incrementRequestCount(batchRequestCounts, request);
        await waitForReadDelay(
          batchDelay?.(request, attempt) ?? requestDelay,
        );

        return shouldFailBatches?.(request, attempt)
          ? unavailable()
          : readBatches(request);
      }),
    ],
    getSummaryRequestCount: () =>
      [...summaryRequestCounts.values()].reduce(
        (total, requestCount) => total + requestCount,
        0,
      ),
    getBatchRequestCount: (page: number, riskOnly: boolean) =>
      [...batchRequestCounts.entries()].reduce(
        (total, [url, requestCount]) => {
          const parsedUrl = new URL(url);

          return parsedUrl.searchParams.get('page') === String(page) &&
            parsedUrl.searchParams.get('riskOnly') === String(riskOnly)
            ? total + requestCount
            : total;
        },
        0,
      ),
  };
};
