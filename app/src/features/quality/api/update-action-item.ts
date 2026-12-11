import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { api } from '@/lib/api-client';
import { MutationConfig } from '@/lib/react-query';
import { ActionItem } from '@/types/api';

export const updateActionItemInputSchema = z
  .object({
    assignee: z.string().trim().min(1, '필수 입력입니다.'),
    content: z.string().trim().min(1, '필수 입력입니다.'),
    status: z.enum(['open', 'in_progress', 'done']),
    expectedVersion: z.number().int().positive(),
  })
  .strict();

export type UpdateActionItemInput = z.infer<
  typeof updateActionItemInputSchema
>;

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
