import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { warningThresholdSchema } from '@/features/quality/api/get-summary';
import { api } from '@/lib/api-client';

const summaryQuerySchema = z
  .object({
    threshold: warningThresholdSchema,
  })
  .strict();

export const GET = async (request: NextRequest) => {
  let input: z.infer<typeof summaryQuerySchema>;

  try {
    input = summaryQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams),
    );
  } catch {
    return NextResponse.json(
      { message: '잘못된 품질 조회 요청입니다.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  try {
    const result = await api.get('/api/summary', {
      params: { threshold: input.threshold },
      server: true,
    });

    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return NextResponse.json(
      { message: '배치 품질 정보를 불러오지 못했습니다.' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } },
    );
  }
};
