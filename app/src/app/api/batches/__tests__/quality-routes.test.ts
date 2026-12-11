import { HttpResponse, http } from 'msw';
import { NextRequest } from 'next/server';
import { expect, test } from 'vitest';

import { env } from '@/config/env';
import { server } from '@/testing/mocks/server';

import { GET as getBatches } from '../route';
import { GET as getSummary } from '../../summary/route';

test(
  'should proxy validated quality reads without exposing stand-in details and reject disallowed stand-in requests',
  { timeout: 15_000 },
  async () => {
    let forwardedBatchUrl: URL | undefined;
    let forwardedSummaryUrl: URL | undefined;

    server.use(
      http.get(`${env.STANDIN_API_URL}/api/batches`, ({ request }) => {
        forwardedBatchUrl = new URL(request.url);

        return HttpResponse.json({
          data: [
            {
              id: 'BATCH-0001',
              defectRate: 2.5,
              downtimePercentage: 3.5,
            },
          ],
          meta: { page: 2, pageSize: 20, total: 1, totalPages: 1 },
        });
      }),
      http.get(`${env.STANDIN_API_URL}/api/summary`, ({ request }) => {
        forwardedSummaryUrl = new URL(request.url);

        return HttpResponse.json({
          totalBatches: 3240,
          averageDefectRate: 2.75,
          riskBatchCount: 376,
          averageDowntimePercentage: 2.5,
        });
      }),
    );

    const batchesResponse = await getBatches(
      new NextRequest(
        'http://localhost/api/batches?page=2&threshold=4.5&riskOnly=true',
      ),
    );
    const summaryResponse = await getSummary(
      new NextRequest('http://localhost/api/summary?threshold=4.5'),
    );

    expect(batchesResponse.status).toBe(200);
    expect(summaryResponse.status).toBe(200);
    expect(await batchesResponse.json()).toMatchObject({
      data: [{ id: 'BATCH-0001' }],
      meta: { page: 2 },
    });
    expect(await summaryResponse.json()).toMatchObject({
      totalBatches: 3240,
    });
    expect(forwardedBatchUrl?.origin).toBe(env.STANDIN_API_URL);
    expect(forwardedBatchUrl?.searchParams).toMatchObject(
      new URLSearchParams({
        page: '2',
        threshold: '4.5',
        riskOnly: 'true',
      }),
    );
    expect(forwardedSummaryUrl?.origin).toBe(env.STANDIN_API_URL);
    expect(forwardedSummaryUrl?.searchParams).toMatchObject(
      new URLSearchParams({ threshold: '4.5' }),
    );
    expect(batchesResponse.headers.get('Cache-Control')).toBe('no-store');
    expect(summaryResponse.headers.get('Cache-Control')).toBe('no-store');

    const malformedRequests = [
      'http://localhost/api/batches?page=0&threshold=4.5&riskOnly=false',
      'http://localhost/api/batches?page=1&threshold=not-a-number&riskOnly=false',
      'http://localhost/api/batches?page=1&threshold=4.5&riskOnly=maybe',
      'http://localhost/api/batches?page=1&threshold=4.5&riskOnly=false&surplus=true',
      'http://localhost/api/summary?threshold=101',
      'http://localhost/api/summary?threshold=4.5&surplus=true',
    ];
    const malformedResponses = await Promise.all(
      malformedRequests.map((url) =>
        url.includes('/batches')
          ? getBatches(new NextRequest(url))
          : getSummary(new NextRequest(url)),
      ),
    );

    for (const response of malformedResponses) {
      expect(response.status).toBe(400);
      expect(response.headers.get('Cache-Control')).toBe('no-store');
    }

    server.use(
      http.get(`${env.STANDIN_API_URL}/api/batches`, () =>
        HttpResponse.json(
          {
            message: 'internal stand-in failed',
            detail: `${env.STANDIN_API_URL} rejected request`,
          },
          { status: 503 },
        ),
      ),
    );

    const failureResponse = await getBatches(
      new NextRequest(
        'http://localhost/api/batches?page=1&threshold=4.5&riskOnly=false',
      ),
    );
    const failureBody = await failureResponse.text();

    expect(failureResponse.status).toBe(502);
    expect(failureResponse.headers.get('Cache-Control')).toBe('no-store');
    expect(failureBody).toContain('배치 품질 정보를 불러오지 못했습니다.');
    expect(failureBody).not.toContain('127.0.0.1');
    expect(failureBody).not.toContain('3101');
    expect(failureBody).not.toContain('STANDIN_API_URL');
    expect(failureBody).not.toContain('internal');

    const disallowedResponses = await Promise.all([
      fetch(`${env.STANDIN_API_URL}/`, { redirect: 'error' }),
      fetch(`${env.STANDIN_API_URL}/api/batches`, {
        method: 'POST',
        redirect: 'error',
      }),
      fetch(`${env.STANDIN_API_URL}/api/not-allowed`, {
        redirect: 'error',
      }),
    ]);

    expect(disallowedResponses.map(({ status }) => status)).toEqual([
      403, 403, 403,
    ]);
  },
);
