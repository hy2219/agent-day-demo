import { ActionStatus } from '@/types/api';

export const ACTION_ITEM_REQUIRED_ERROR_MESSAGE = '필수 입력입니다.';
export const ACTION_ITEM_TRANSITION_ERROR_CODE =
  'ACTION_ITEM_INVALID_TRANSITION';
export const ACTION_ITEM_TRANSITION_ERROR_MESSAGE =
  '상태는 열림 → 진행 → 완료 순서로만 바꿀 수 있습니다.';

export class ActionItemTransitionError extends Error {
  readonly code = ACTION_ITEM_TRANSITION_ERROR_CODE;

  constructor() {
    super(ACTION_ITEM_TRANSITION_ERROR_MESSAGE);
    this.name = 'ActionItemTransitionError';
  }
}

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

export const assertValidActionItemTransition = (
  current: ActionStatus,
  next: ActionStatus,
) => {
  if (!canTransitionActionStatus(current, next)) {
    throw new ActionItemTransitionError();
  }
};
