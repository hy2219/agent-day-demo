import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { api } from '@/lib/api-client';
import { getBatchesInputSchema } from '@/features/quality/api/get-batches';

const batchesQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  threshold: getBatchesInputSchema.shape.threshold,
});

export const GET = async (request: NextRequest) => {
  try {
    const { page, threshold } = batchesQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams),
    );
    const result = await api.get('/api/batches', {
      params: { page, threshold },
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
