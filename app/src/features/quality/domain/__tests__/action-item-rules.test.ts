import { expect, test } from 'vitest';

import { ActionStatus } from '@/types/api';

import { canTransitionActionStatus } from '../action-item-rules';

test('should allow sequential status transitions open to in_progress to done and allow editing details while keeping done', () => {
  const transitions: ReadonlyArray<
    readonly [ActionStatus, ActionStatus, boolean]
  > = [
    ['open', 'open', true],
    ['open', 'in_progress', true],
    ['open', 'done', false],
    ['in_progress', 'open', false],
    ['in_progress', 'in_progress', true],
    ['in_progress', 'done', true],
    ['done', 'open', false],
    ['done', 'in_progress', false],
    ['done', 'done', true],
  ];

  transitions.forEach(([current, next, expected]) => {
    expect(canTransitionActionStatus(current, next)).toBe(expected);
  });
});
