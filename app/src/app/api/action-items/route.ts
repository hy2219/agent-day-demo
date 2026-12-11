import { NextRequest } from 'next/server';

import {
  actionItemForBatchSchema,
  createActionItemInputSchema,
  parseActionItemConflictError,
  parseActionItemIneligibleError,
} from '@/features/quality/api/create-action-item';
import {
  actionItemNoStoreJson,
  hasJsonContentType,
} from '@/lib/action-item-route';
import { api } from '@/lib/api-client';

export const POST = async (request: NextRequest) => {
  let input;

  try {
    if (!hasJsonContentType(request)) throw new Error();
    input = createActionItemInputSchema.parse(await request.json());
  } catch {
    return actionItemNoStoreJson(
      { message: '잘못된 시정조치 등록 요청입니다.' },
      400,
    );
  }

  try {
    const actionItem = actionItemForBatchSchema(input.batchId).parse(
      await api.post('/api/action-items', input, {
        server: true,
      }),
    );

    return actionItemNoStoreJson(actionItem, 201);
  } catch (error) {
    const conflictError = parseActionItemConflictError(
      error,
      input.batchId,
    );
    const ineligibleError = parseActionItemIneligibleError(error);

    if (conflictError) {
      return actionItemNoStoreJson(conflictError, 409);
    }
    if (ineligibleError) {
      return actionItemNoStoreJson(ineligibleError, 422);
    }

    return actionItemNoStoreJson(
      { message: '시정조치를 등록하지 못했습니다.' },
      502,
    );
  }
};
