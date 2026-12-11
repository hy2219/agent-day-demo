import { expect, test } from 'vitest';

import { ActionStatus } from '@/types/api';

import { createActionItemInputSchema } from '../../api/create-action-item';
import { updateActionItemInputSchema } from '../../api/update-action-item';
import {
  ACTION_ITEM_REQUIRED_ERROR_MESSAGE,
  ACTION_ITEM_TRANSITION_ERROR_CODE,
  ACTION_ITEM_TRANSITION_ERROR_MESSAGE,
  assertValidActionItemTransition,
  canTransitionActionStatus,
} from '../action-item-rules';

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

test('should reject empty or whitespace-only fields and reject skipping or reverting action status transitions', () => {
  const requiredCreateFields = [
    { assignee: '', content: '조치 내용' },
    { assignee: '   ', content: '조치 내용' },
    { assignee: '담당자', content: '' },
    { assignee: '담당자', content: '   ' },
  ];
  const requiredUpdateFields = [
    { assignee: '', content: '조치 내용' },
    { assignee: '   ', content: '조치 내용' },
    { assignee: '담당자', content: '' },
    { assignee: '담당자', content: '   ' },
  ];

  requiredCreateFields.forEach((input) => {
    expect(() =>
      createActionItemInputSchema.parse({
        ...input,
        batchId: 'BATCH-0003',
        threshold: 4.5,
      }),
    ).toThrow(ACTION_ITEM_REQUIRED_ERROR_MESSAGE);
  });
  requiredUpdateFields.forEach((input) => {
    expect(() =>
      updateActionItemInputSchema.parse({
        ...input,
        status: 'open',
        expectedVersion: 1,
      }),
    ).toThrow(ACTION_ITEM_REQUIRED_ERROR_MESSAGE);
  });

  const invalidTransitions: ReadonlyArray<
    readonly [ActionStatus, ActionStatus]
  > = [
    ['open', 'done'],
    ['in_progress', 'open'],
    ['done', 'in_progress'],
    ['done', 'open'],
  ];

  invalidTransitions.forEach(([current, next]) => {
    expect(() => assertValidActionItemTransition(current, next)).toThrow(
      expect.objectContaining({
        code: ACTION_ITEM_TRANSITION_ERROR_CODE,
        message: ACTION_ITEM_TRANSITION_ERROR_MESSAGE,
      }),
    );
  });
});
