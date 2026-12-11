import { NextRequest, NextResponse } from 'next/server';

import {
  createActionItemInputSchema,
  parseActionItemConflictError,
  parseActionItemIneligibleError,
} from '@/features/quality/api/create-action-item';
import { api } from '@/lib/api-client';

export const POST = async (request: NextRequest) => {
  let input;

  try {
    input = createActionItemInputSchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { message: '잘못된 시정조치 등록 요청입니다.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  try {
    const actionItem = await api.post('/api/action-items', input, {
      server: true,
    });

    return NextResponse.json(actionItem, {
      status: 201,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    const conflictError = parseActionItemConflictError(error);
    const ineligibleError = parseActionItemIneligibleError(error);

    if (conflictError) {
      return NextResponse.json(conflictError, {
        status: 409,
        headers: { 'Cache-Control': 'no-store' },
      });
    }
    if (ineligibleError) {
      return NextResponse.json(ineligibleError, {
        status: 422,
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    return NextResponse.json(
      { message: '시정조치를 등록하지 못했습니다.' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } },
    );
  }
};
