import { ActionItem } from '@/types/api';
import { canTransitionActionStatus } from '@/features/quality/domain/action-item-rules';

const actionItems = new Map<string, ActionItem>();

export const readActionItem = (batchId: string) =>
  actionItems.get(batchId) ?? null;

export const createActionItem = (
  input: Omit<ActionItem, 'status' | 'version' | 'updatedAt'>,
): ActionItem => {
  const actionItem: ActionItem = {
    ...input,
    status: 'open',
    version: 1,
    updatedAt: new Date().toISOString(),
  };

  actionItems.set(actionItem.batchId, actionItem);

  return actionItem;
};

export const updateActionItem = (
  batchId: string,
  input: Pick<ActionItem, 'assignee' | 'content' | 'status'> & {
    expectedVersion: number;
  },
): ActionItem | null => {
  const current = readActionItem(batchId);

  if (
    !current ||
    current.version !== input.expectedVersion ||
    !canTransitionActionStatus(current.status, input.status)
  ) {
    return null;
  }

  const actionItem: ActionItem = {
    batchId,
    assignee: input.assignee,
    content: input.content,
    status: input.status,
    version: current.version + 1,
    updatedAt: new Date().toISOString(),
  };

  actionItems.set(batchId, actionItem);

  return actionItem;
};

export const resetActionItems = () => {
  actionItems.clear();
};
