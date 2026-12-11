import { NextRequest } from 'next/server';

import {
  actionItemBatchIdSchema,
  actionItemForBatchSchema,
  parseActionItemConflictError,
} from '@/features/quality/api/create-action-item';
import {
  parseActionItemTransitionError,
  updateActionItemInputSchema,
} from '@/features/quality/api/update-action-item';
import {
  actionItemNoStoreJson,
  hasJsonContentType,
} from '@/lib/action-item-route';
import { api } from '@/lib/api-client';

type RouteContext = {
  params: Promise<{ batchId: string }>;
};

export const PATCH = async (
  request: NextRequest,
  context: RouteContext,
) => {
  let input;
  let batchId;

  try {
    if (!hasJsonContentType(request)) throw new Error();
    batchId = actionItemBatchIdSchema.parse(
      (await context.params).batchId,
    );
    input = updateActionItemInputSchema.parse(await request.json());
  } catch {
    return actionItemNoStoreJson(
      { message: '잘못된 시정조치 수정 요청입니다.' },
      400,
    );
  }

  try {
    const actionItem = actionItemForBatchSchema(batchId).parse(
      await api.patch(`/api/action-items/${batchId}`, input, {
        server: true,
      }),
    );

    return actionItemNoStoreJson(actionItem, 200);
  } catch (error) {
    const conflictError = parseActionItemConflictError(error, batchId);
    const transitionError = parseActionItemTransitionError(error);

    if (conflictError) {
      return actionItemNoStoreJson(conflictError, 409);
    }
    if (transitionError) {
      return actionItemNoStoreJson(transitionError, 422);
    }

    return actionItemNoStoreJson(
      { message: '시정조치를 수정하지 못했습니다.' },
      502,
    );
  }
};
