import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { warningThresholdSchema } from '@/features/quality/api/get-summary';
import { ACTION_ITEM_REQUIRED_ERROR_MESSAGE } from '@/features/quality/domain/action-item-rules';
import { api, ApiError } from '@/lib/api-client';
import { MutationConfig } from '@/lib/react-query';
import { ActionItem } from '@/types/api';

export const actionItemBatchIdSchema = z
  .string()
  .regex(/^BATCH-\d{4}$/);

export const createActionItemInputSchema = z
  .object({
    batchId: actionItemBatchIdSchema,
    assignee: z
      .string()
      .trim()
      .min(1, ACTION_ITEM_REQUIRED_ERROR_MESSAGE),
    content: z
      .string()
      .trim()
      .min(1, ACTION_ITEM_REQUIRED_ERROR_MESSAGE),
    threshold: warningThresholdSchema,
  })
  .strict();

export const actionItemSchema = z
  .object({
    batchId: actionItemBatchIdSchema,
    assignee: z.string(),
    content: z.string(),
    status: z.enum(['open', 'in_progress', 'done']),
    version: z.number().int().positive(),
    updatedAt: z.string().datetime(),
  })
  .strip();

export type CreateActionItemInput = z.infer<
  typeof createActionItemInputSchema
>;

export const actionItemForBatchSchema = (batchId: string) =>
  actionItemSchema.extend({ batchId: z.literal(batchId) });

const actionItemConflictErrorSchema = (batchId?: string) =>
  z
    .object({
      status: z.literal(409),
      body: z
        .object({
          code: z.literal('ACTION_ITEM_CONFLICT'),
          message: z.string(),
          latestActionItem: batchId
            ? actionItemForBatchSchema(batchId)
            : actionItemSchema,
        })
        .strict(),
    })
    .strict()
    .transform(({ body }) => ({
      code: body.code,
      message:
        '다른 사용자가 먼저 시정조치를 저장했습니다. 최신 기록을 확인하세요.',
      latestActionItem: body.latestActionItem,
    }));

export const parseActionItemConflictError = (
  error: unknown,
  batchId?: string,
) => {
  if (!(error instanceof ApiError)) return null;

  const result = actionItemConflictErrorSchema(batchId).safeParse({
    status: error.status,
    body: error.responseBody,
  });

  return result.success ? result.data : null;
};

export const actionItemIneligibleErrorSchema = z
  .object({
    status: z.literal(422),
    body: z
      .object({
        code: z.literal('ACTION_ITEM_INELIGIBLE'),
        message: z.literal(
          '이 배치에는 새 시정조치를 등록할 수 없습니다.',
        ),
      })
      .strict(),
  })
  .strict()
  .transform(({ body }) => body);

export const parseActionItemIneligibleError = (error: unknown) => {
  if (!(error instanceof ApiError)) return null;

  const result = actionItemIneligibleErrorSchema.safeParse({
    status: error.status,
    body: error.responseBody,
  });

  return result.success ? result.data : null;
};

export const createActionItem = ({
  data,
}: {
  data: CreateActionItemInput;
}): Promise<ActionItem> => api.post('/api/action-items', data);

type UseCreateActionItemOptions = {
  mutationConfig?: MutationConfig<typeof createActionItem>;
};

export const useCreateActionItem = ({
  mutationConfig,
}: UseCreateActionItemOptions = {}) => {
  const queryClient = useQueryClient();
  const { onSuccess, ...restConfig } = mutationConfig ?? {};

  return useMutation({
    ...restConfig,
    mutationFn: createActionItem,
    onSuccess: async (...args) => {
      await queryClient.invalidateQueries({ queryKey: ['batches'] });
      onSuccess?.(...args);
    },
  });
};
