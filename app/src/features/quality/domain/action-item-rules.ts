import { ActionStatus } from '@/types/api';

export const canTransitionActionStatus = (
  current: ActionStatus,
  next: ActionStatus,
): boolean =>
  (current === 'open' && (next === 'open' || next === 'in_progress')) ||
  (current === 'in_progress' &&
    (next === 'in_progress' || next === 'done')) ||
  (current === 'done' && next === 'done');

export const getNextActionStatuses = (
  current: ActionStatus,
): ActionStatus[] =>
  (['open', 'in_progress', 'done'] as const).filter((next) =>
    canTransitionActionStatus(current, next),
  );
