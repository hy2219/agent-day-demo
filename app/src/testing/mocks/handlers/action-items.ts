import { HttpResponse, http } from 'msw';
import { z } from 'zod';

import { env } from '@/config/env';
import {
  ACTION_ITEM_REQUIRED_ERROR_MESSAGE,
  ACTION_ITEM_TRANSITION_ERROR_CODE,
  ACTION_ITEM_TRANSITION_ERROR_MESSAGE,
  ActionItemTransitionError,
} from '@/features/quality/domain/action-item-rules';
import { isRiskBatch } from '@/features/quality/domain/quality-rules';

import { loadCsvBatches } from '../csv-batches';
import {
  ActionItemConflictError,
  createActionItem,
  updateActionItem,
} from '../action-items-store';

const actionItemInputSchema = z
  .object({
    batchId: z.string().regex(/^BATCH-\d{4}$/),
    assignee: z
      .string()
      .trim()
      .min(1, ACTION_ITEM_REQUIRED_ERROR_MESSAGE),
    content: z
      .string()
      .trim()
      .min(1, ACTION_ITEM_REQUIRED_ERROR_MESSAGE),
    threshold: z.number().min(0).max(100),
  })
  .strict();

const createActionItemsHandler = (origin: string) =>
  http.post(`${origin}/api/action-items`, async ({ request }) => {
    const result = actionItemInputSchema.safeParse(await request.json());

    if (!result.success) {
      return HttpResponse.json(
        { message: '잘못된 시정조치 등록 요청입니다.' },
        { status: 400 },
      );
    }
    const batches = await loadCsvBatches();
    const batch = batches.find(({ id }) => id === result.data.batchId);

    if (!batch || !isRiskBatch(batch.defectRate, result.data.threshold)) {
      return HttpResponse.json(
        {
          code: 'ACTION_ITEM_INELIGIBLE',
          message: '이 배치에는 새 시정조치를 등록할 수 없습니다.',
        },
        { status: 422 },
      );
    }

    try {
      return HttpResponse.json(
        await createActionItem({
          batchId: result.data.batchId,
          assignee: result.data.assignee,
          content: result.data.content,
        }),
        { status: 201 },
      );
    } catch (error) {
      if (error instanceof ActionItemConflictError) {
        return HttpResponse.json(
          {
            code: 'ACTION_ITEM_CONFLICT',
            message:
              '다른 사용자가 먼저 시정조치를 저장했습니다. 최신 기록을 확인하세요.',
            latestActionItem: error.latestActionItem,
          },
          { status: 409 },
        );
      }

      throw error;
    }
  });

const updateActionItemInputSchema = z
  .object({
    assignee: z
      .string()
      .trim()
      .min(1, ACTION_ITEM_REQUIRED_ERROR_MESSAGE),
    content: z
      .string()
      .trim()
      .min(1, ACTION_ITEM_REQUIRED_ERROR_MESSAGE),
    status: z.enum(['open', 'in_progress', 'done']),
    expectedVersion: z.number().int().positive(),
  })
  .strict();

const updateActionItemsHandler = (origin: string) =>
  http.patch(
    `${origin}/api/action-items/:batchId`,
    async ({ params, request }) => {
      const batchId = String(params.batchId);

      if (!/^BATCH-\d{4}$/.test(batchId)) {
        return HttpResponse.json(
          { message: '잘못된 시정조치 수정 요청입니다.' },
          { status: 400 },
        );
      }

      const result = updateActionItemInputSchema.safeParse(
        await request.json(),
      );

      if (!result.success) {
        return HttpResponse.json(
          { message: '잘못된 시정조치 수정 요청입니다.' },
          { status: 400 },
        );
      }

      try {
        const actionItem = await updateActionItem(batchId, result.data);

        return actionItem
          ? HttpResponse.json(actionItem)
          : HttpResponse.json(
              { message: '시정조치를 수정하지 못했습니다.' },
              { status: 409 },
            );
      } catch (error) {
        if (error instanceof ActionItemConflictError) {
          return HttpResponse.json(
            {
              code: 'ACTION_ITEM_CONFLICT',
              message:
                '다른 사용자가 먼저 시정조치를 저장했습니다. 최신 기록을 확인하세요.',
              latestActionItem: error.latestActionItem,
            },
            { status: 409 },
          );
        }
        if (error instanceof ActionItemTransitionError) {
          return HttpResponse.json(
            {
              code: ACTION_ITEM_TRANSITION_ERROR_CODE,
              message: ACTION_ITEM_TRANSITION_ERROR_MESSAGE,
            },
            { status: 422 },
          );
        }

        throw error;
      }
    },
  );

export const actionItemHandlers = [
  createActionItemsHandler(env.STANDIN_API_URL),
  createActionItemsHandler('*'),
  updateActionItemsHandler(env.STANDIN_API_URL),
  updateActionItemsHandler('*'),
];
