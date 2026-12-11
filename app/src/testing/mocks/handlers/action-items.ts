import { HttpResponse, http } from 'msw';
import { z } from 'zod';

import { env } from '@/config/env';
import { isRiskBatch } from '@/features/quality/domain/quality-rules';

import { loadCsvBatches } from '../csv-batches';
import { createActionItem } from '../action-items-store';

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
        { message: '이 배치에는 새 시정조치를 등록할 수 없습니다.' },
        { status: 400 },
      );
    }

    return HttpResponse.json(
      createActionItem({
        batchId: result.data.batchId,
        assignee: result.data.assignee,
        content: result.data.content,
      }),
      { status: 201 },
    );
  });

export const actionItemHandlers = [
  createActionItemsHandler(env.STANDIN_API_URL),
  createActionItemsHandler('*'),
];
