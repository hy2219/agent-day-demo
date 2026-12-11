import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { warningThresholdSchema } from '@/features/quality/api/get-summary';
import { api } from '@/lib/api-client';
import { MutationConfig } from '@/lib/react-query';
import { ActionItem } from '@/types/api';

export const createActionItemInputSchema = z
  .object({
    batchId: z.string().regex(/^BATCH-\d{4}$/),
    assignee: z.string().trim().min(1, '필수 입력입니다.'),
    content: z.string().trim().min(1, '필수 입력입니다.'),
    threshold: warningThresholdSchema,
  })
  .strict();

export type CreateActionItemInput = z.infer<
  typeof createActionItemInputSchema
>;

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
