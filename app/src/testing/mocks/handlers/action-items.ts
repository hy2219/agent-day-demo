import { HttpResponse, http } from 'msw';
import { z } from 'zod';

import { env } from '@/config/env';
import { isRiskBatch } from '@/features/quality/domain/quality-rules';

import { loadCsvBatches } from '../csv-batches';
import {
  createActionItem,
  updateActionItem,
} from '../action-items-store';

const actionItemInputSchema = z
  .object({
    batchId: z.string().regex(/^BATCH-\d{4}$/),
    assignee: z.string().trim().min(1),
    content: z.string().trim().min(1),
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

    return HttpResponse.json(
      await createActionItem({
        batchId: result.data.batchId,
        assignee: result.data.assignee,
        content: result.data.content,
      }),
      { status: 201 },
    );
  });

const updateActionItemInputSchema = z
  .object({
    assignee: z.string().trim().min(1),
    content: z.string().trim().min(1),
    status: z.enum(['open', 'in_progress', 'done']),
    expectedVersion: z.number().int().positive(),
  })
  .strict();

const updateActionItemsHandler = (origin: string) =>
  http.patch(
    `${origin}/api/action-items/:batchId`,
    async ({ params, request }) => {
      const result = updateActionItemInputSchema.safeParse(
        await request.json(),
      );
      const batchId = String(params.batchId);

      if (!result.success) {
        return HttpResponse.json(
          { message: '잘못된 시정조치 수정 요청입니다.' },
          { status: 400 },
        );
      }

      const actionItem = await updateActionItem(batchId, result.data);

      return actionItem
        ? HttpResponse.json(actionItem)
        : HttpResponse.json(
            { message: '시정조치를 수정하지 못했습니다.' },
            { status: 409 },
          );
    },
  );

export const actionItemHandlers = [
  createActionItemsHandler(env.STANDIN_API_URL),
  createActionItemsHandler('*'),
  updateActionItemsHandler(env.STANDIN_API_URL),
  updateActionItemsHandler('*'),
];
