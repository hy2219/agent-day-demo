import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { warningThresholdSchema } from '@/features/quality/api/get-summary';
import { api } from '@/lib/api-client';

const summaryQuerySchema = z.object({
  threshold: warningThresholdSchema,
});

export const GET = async (request: NextRequest) => {
  try {
    const { threshold } = summaryQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams),
    );
    const result = await api.get('/api/summary', {
      params: { threshold },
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
