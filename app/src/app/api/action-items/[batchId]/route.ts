import { NextRequest, NextResponse } from 'next/server';

import { parseActionItemConflictError } from '@/features/quality/api/create-action-item';
import {
  parseActionItemTransitionError,
  updateActionItemInputSchema,
} from '@/features/quality/api/update-action-item';
import { api } from '@/lib/api-client';

type RouteContext = {
  params: Promise<{ batchId: string }>;
};

export const PATCH = async (
  request: NextRequest,
  context: RouteContext,
) => {
  let input;

  try {
    input = updateActionItemInputSchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { message: '잘못된 시정조치 수정 요청입니다.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  try {
    const { batchId } = await context.params;
    const actionItem = await api.patch(
      `/api/action-items/${batchId}`,
      input,
      { server: true },
    );

    return NextResponse.json(actionItem, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    const conflictError = parseActionItemConflictError(error);
    const transitionError = parseActionItemTransitionError(error);

    if (conflictError) {
      return NextResponse.json(conflictError, {
        status: 409,
        headers: { 'Cache-Control': 'no-store' },
      });
    }
    if (transitionError) {
      return NextResponse.json(transitionError, {
        status: 422,
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    return NextResponse.json(
      { message: '시정조치를 수정하지 못했습니다.' },
      { status: 502, headers: { 'Cache-Control': 'no-store' } },
    );
  }
};
