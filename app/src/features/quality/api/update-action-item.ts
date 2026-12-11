import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import {
  ACTION_ITEM_REQUIRED_ERROR_MESSAGE,
  ACTION_ITEM_TRANSITION_ERROR_CODE,
  ACTION_ITEM_TRANSITION_ERROR_MESSAGE,
} from '@/features/quality/domain/action-item-rules';
import { api, ApiError } from '@/lib/api-client';
import { MutationConfig } from '@/lib/react-query';
import { ActionItem } from '@/types/api';

export const updateActionItemInputSchema = z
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

export type UpdateActionItemInput = z.infer<
  typeof updateActionItemInputSchema
>;

export const actionItemTransitionErrorSchema = z
  .object({
    status: z.literal(422),
    body: z
      .object({
        code: z.literal(ACTION_ITEM_TRANSITION_ERROR_CODE),
        message: z.literal(ACTION_ITEM_TRANSITION_ERROR_MESSAGE),
      })
      .strict(),
  })
  .strict()
  .transform(() => ({
    code: ACTION_ITEM_TRANSITION_ERROR_CODE,
    message: ACTION_ITEM_TRANSITION_ERROR_MESSAGE,
  }));

export const parseActionItemTransitionError = (error: unknown) => {
  if (!(error instanceof ApiError)) return null;

  const result = actionItemTransitionErrorSchema.safeParse({
    status: error.status,
    body: error.responseBody,
  });

  return result.success ? result.data : null;
};

export const updateActionItem = ({
  batchId,
  data,
}: {
  batchId: string;
  data: UpdateActionItemInput;
}): Promise<ActionItem> =>
  api.patch(`/api/action-items/${batchId}`, data);

type UseUpdateActionItemOptions = {
  mutationConfig?: MutationConfig<typeof updateActionItem>;
};

export const useUpdateActionItem = ({
  mutationConfig,
}: UseUpdateActionItemOptions = {}) => {
  const queryClient = useQueryClient();
  const { onSuccess, ...restConfig } = mutationConfig ?? {};

  return useMutation({
    ...restConfig,
    mutationFn: updateActionItem,
    onSuccess: async (...args) => {
      await queryClient.invalidateQueries({ queryKey: ['batches'] });
      onSuccess?.(...args);
    },
  });
};
