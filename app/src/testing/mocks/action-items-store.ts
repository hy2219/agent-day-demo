import { ActionItem } from '@/types/api';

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

export const resetActionItems = () => {
  actionItems.clear();
};
