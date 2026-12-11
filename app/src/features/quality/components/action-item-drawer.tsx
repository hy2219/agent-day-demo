'use client';

import { Button } from '@repo/ui/button';
import {
  Form,
  FormDrawer,
  InputField,
  Select,
  TextareaField,
} from '@repo/ui/form';
import { RefObject, useEffect, useState } from 'react';

import {
  createActionItemInputSchema,
  parseActionItemConflictError,
  parseActionItemIneligibleError,
  useCreateActionItem,
} from '@/features/quality/api/create-action-item';
import {
  parseActionItemTransitionError,
  updateActionItemInputSchema,
  useUpdateActionItem,
} from '@/features/quality/api/update-action-item';
import {
  canTransitionActionStatus,
  getNextActionStatuses,
} from '@/features/quality/domain/action-item-rules';
import { ActionItem, ActionStatus } from '@/types/api';

type ActionItemDrawerProps = {
  batchId: string | null;
  actionItem: ActionItem | null;
  threshold: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusRef: RefObject<HTMLElement | null>;
};

type ConflictSnapshot = NonNullable<
  ReturnType<typeof parseActionItemConflictError>
>;

export const ActionItemDrawer = ({
  batchId,
  actionItem,
  threshold,
  open,
  onOpenChange,
  returnFocusRef,
}: ActionItemDrawerProps) => {
  const createMutation = useCreateActionItem();
  const updateMutation = useUpdateActionItem();
  const { reset: resetCreateMutation } = createMutation;
  const { reset: resetUpdateMutation } = updateMutation;
  const [lastAttempt, setLastAttempt] = useState<'create' | 'update'>(
    actionItem ? 'update' : 'create',
  );
  const [conflictSnapshot, setConflictSnapshot] =
    useState<ConflictSnapshot | null>(null);
  const [invalidConflictStatus, setInvalidConflictStatus] =
    useState(false);
  const lastMutation =
    lastAttempt === 'update' ? updateMutation : createMutation;
  const latestActionItem =
    conflictSnapshot?.latestActionItem ?? actionItem;
  const mutationError =
    parseActionItemIneligibleError(lastMutation.error) ??
    parseActionItemTransitionError(lastMutation.error);
  const lastErrorIsHandled =
    Boolean(mutationError) ||
    Boolean(parseActionItemConflictError(lastMutation.error));
  const hasGenericError =
    Boolean(lastMutation.error) && !lastErrorIsHandled;
  const statusLabels: Record<ActionStatus, string> = {
    open: '열림',
    in_progress: '진행',
    done: '완료',
  };

  useEffect(() => {
    if (open) {
      resetCreateMutation();
      resetUpdateMutation();
    }
  }, [open, resetCreateMutation, resetUpdateMutation]);

  return (
    <FormDrawer
      title={actionItem ? '시정조치 수정' : '시정조치 등록'}
      description={
        actionItem
          ? '담당자와 조치 내용을 수정하고 다음 상태로 진행합니다.'
          : '담당자와 조치 내용을 입력하면 상태는 열림으로 등록됩니다.'
      }
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          resetCreateMutation();
          resetUpdateMutation();
          setLastAttempt(actionItem ? 'update' : 'create');
          setConflictSnapshot(null);
          setInvalidConflictStatus(false);
        }
        onOpenChange(nextOpen);
      }}
      isDone={createMutation.isSuccess || updateMutation.isSuccess}
      returnFocusRef={returnFocusRef}
      closeLabel="닫기"
      submitButton={
        <Button
          form={actionItem ? 'update-action-item' : 'create-action-item'}
          type="submit"
          isLoading={createMutation.isPending || updateMutation.isPending}
          disabled={Boolean(conflictSnapshot)}
        >
          저장
        </Button>
      }
    >
      {conflictSnapshot && (
        <div role="alert" className="mx-6 space-y-3 text-sm">
          <p className="text-destructive">
            {conflictSnapshot.message}
          </p>
          <dl className="space-y-1">
            <div>
              <dt>최신 담당자</dt>
              <dd>{latestActionItem?.assignee}</dd>
            </div>
            <div>
              <dt>최신 조치 내용</dt>
              <dd>{latestActionItem?.content}</dd>
            </div>
            <div>
              <dt>최신 상태</dt>
              <dd>
                {actionItem
                  ? `최신 상태: ${statusLabels[latestActionItem!.status]}`
                  : statusLabels[latestActionItem!.status]}
              </dd>
            </div>
          </dl>
          <Button
            form={actionItem ? 'update-action-item' : 'create-action-item'}
            type="submit"
            name="action-item-submit-intent"
            value="resave"
          >
            최신 기록을 기준으로 다시 저장
          </Button>
        </div>
      )}
      {mutationError && (
        <p role="alert" className="mx-6 text-sm text-destructive">
          {mutationError.message}
        </p>
      )}
      {hasGenericError && (
        <p role="alert" className="mx-6 text-sm text-destructive">
          시정조치를 저장하지 못했습니다. 다시 시도해 주세요.
        </p>
      )}
      {actionItem ? (
        <Form
          id="update-action-item"
          schema={updateActionItemInputSchema}
          options={{
            defaultValues: {
              assignee: actionItem.assignee,
              content: actionItem.content,
              status: actionItem.status,
              expectedVersion: actionItem.version,
            },
          }}
          onSubmit={(values, event) => {
            const submitter = (
              event?.nativeEvent as SubmitEvent | undefined
            )?.submitter;
            const isDeliberateResave =
              submitter instanceof HTMLButtonElement &&
              submitter.name === 'action-item-submit-intent' &&
              submitter.value === 'resave';

            if (conflictSnapshot && !isDeliberateResave) return;

            const baseActionItem =
              conflictSnapshot?.latestActionItem ?? actionItem;

            if (
              isDeliberateResave &&
              !canTransitionActionStatus(
                baseActionItem.status,
                values.status,
              )
            ) {
              setInvalidConflictStatus(true);
              return;
            }

            setLastAttempt('update');
            setInvalidConflictStatus(false);
            updateMutation.mutate(
              {
                batchId: batchId ?? '',
                data: {
                  ...values,
                  expectedVersion: baseActionItem.version,
                },
              },
              {
                onError: (error) => {
                  const nextConflict =
                    parseActionItemConflictError(error);

                  if (nextConflict) {
                    setConflictSnapshot(nextConflict);
                  }
                },
              },
            );
          }}
        >
          {({ register, formState, watch }) => {
            const draftStatus = watch('status');
            const statusOptions = getNextActionStatuses(
              latestActionItem?.status ?? actionItem.status,
            );

            if (!statusOptions.includes(draftStatus)) {
              statusOptions.unshift(draftStatus);
            }

            const showInvalidStatus =
              Boolean(conflictSnapshot) &&
              invalidConflictStatus &&
              !canTransitionActionStatus(
                latestActionItem?.status ?? actionItem.status,
                draftStatus,
              );

            return (
              <>
                <InputField
                  label="담당자"
                  registration={register('assignee')}
                  error={formState.errors.assignee}
                />
                <TextareaField
                  label="조치 내용"
                  registration={register('content')}
                  error={formState.errors.content}
                />
                <Select
                  label="상태"
                  registration={register('status')}
                  error={formState.errors.status}
                  options={statusOptions.map((status) => ({
                    label: statusLabels[status],
                    value: status,
                  }))}
                />
                {showInvalidStatus && (
                  <p role="alert" className="text-sm text-destructive">
                    상태는 최신 기록에서 선택할 수 있는 값이어야 합니다.
                  </p>
                )}
              </>
            );
          }}
        </Form>
      ) : (
        <Form
          id="create-action-item"
          schema={createActionItemInputSchema}
          options={{
            defaultValues: {
              batchId: batchId ?? '',
              assignee: '',
              content: '',
              threshold,
            },
          }}
          onSubmit={(values, event) => {
            const submitter = (
              event?.nativeEvent as SubmitEvent | undefined
            )?.submitter;
            const isDeliberateResave =
              submitter instanceof HTMLButtonElement &&
              submitter.name === 'action-item-submit-intent' &&
              submitter.value === 'resave';

            if (conflictSnapshot) {
              if (!isDeliberateResave) return;

              setLastAttempt('update');
              updateMutation.mutate(
                {
                  batchId: values.batchId,
                  data: {
                    assignee: values.assignee,
                    content: values.content,
                    status:
                      conflictSnapshot.latestActionItem.status,
                    expectedVersion:
                      conflictSnapshot.latestActionItem.version,
                  },
                },
                {
                  onError: (error) => {
                    const nextConflict =
                      parseActionItemConflictError(error);

                    if (nextConflict) {
                      setConflictSnapshot(nextConflict);
                    }
                  },
                },
              );
              return;
            }

            setLastAttempt('create');
            createMutation.mutate(
              { data: values },
              {
                onError: (error) => {
                  const nextConflict =
                    parseActionItemConflictError(error);

                  if (nextConflict) {
                    setConflictSnapshot(nextConflict);
                  }
                },
              },
            );
          }}
        >
          {({ register, formState }) => (
            <>
              <InputField
                label="담당자"
                registration={register('assignee')}
                error={formState.errors.assignee}
              />
              <TextareaField
                label="조치 내용"
                registration={register('content')}
                error={formState.errors.content}
              />
            </>
          )}
        </Form>
      )}
    </FormDrawer>
  );
};
