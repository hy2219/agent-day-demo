import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { api } from '@/lib/api-client';
import { getBatchesInputSchema } from '@/features/quality/api/get-batches';

const batchesQuerySchema = z
  .object({
    page: z.coerce.number().int().positive().default(1),
    threshold: getBatchesInputSchema.shape.threshold,
    riskOnly: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
  })
  .strict();

export const GET = async (request: NextRequest) => {
  let input: z.infer<typeof batchesQuerySchema>;

  try {
    input = batchesQuerySchema.parse(
      Object.fromEntries(request.nextUrl.searchParams),
    );
  } catch {
    return NextResponse.json(
      { message: '잘못된 품질 조회 요청입니다.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  try {
    const result = await api.get('/api/batches', {
      params: {
        page: input.page,
        threshold: input.threshold,
        riskOnly: String(input.riskOnly),
      },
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
