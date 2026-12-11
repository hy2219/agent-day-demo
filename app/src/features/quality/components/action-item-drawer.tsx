'use client';

import { Button } from '@repo/ui/button';
import {
  Form,
  FormDrawer,
  InputField,
  Select,
  TextareaField,
} from '@repo/ui/form';
import { RefObject, useEffect } from 'react';

import {
  createActionItemInputSchema,
  parseActionItemIneligibleError,
  useCreateActionItem,
} from '@/features/quality/api/create-action-item';
import {
  parseActionItemTransitionError,
  updateActionItemInputSchema,
  useUpdateActionItem,
} from '@/features/quality/api/update-action-item';
import { getNextActionStatuses } from '@/features/quality/domain/action-item-rules';
import { ActionItem, ActionStatus } from '@/types/api';

type ActionItemDrawerProps = {
  batchId: string | null;
  actionItem: ActionItem | null;
  threshold: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusRef: RefObject<HTMLElement | null>;
};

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
  const mutation = actionItem ? updateMutation : createMutation;
  const { reset } = mutation;
  const mutationError =
    parseActionItemIneligibleError(mutation.error) ??
    parseActionItemTransitionError(mutation.error);
  const statusLabels: Record<ActionStatus, string> = {
    open: '열림',
    in_progress: '진행',
    done: '완료',
  };

  useEffect(() => {
    if (open) reset();
  }, [open, reset]);

  return (
    <FormDrawer
      title={actionItem ? '시정조치 수정' : '시정조치 등록'}
      description={
        actionItem
          ? '담당자와 조치 내용을 수정하고 다음 상태로 진행합니다.'
          : '담당자와 조치 내용을 입력하면 상태는 열림으로 등록됩니다.'
      }
      open={open}
      onOpenChange={onOpenChange}
      isDone={mutation.isSuccess}
      returnFocusRef={returnFocusRef}
      closeLabel="닫기"
      submitButton={
        <Button
          form={actionItem ? 'update-action-item' : 'create-action-item'}
          type="submit"
          isLoading={mutation.isPending}
        >
          저장
        </Button>
      }
    >
      {mutationError && (
        <p role="alert" className="mx-6 text-sm text-destructive">
          {mutationError.message}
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
          onSubmit={(values) => {
            updateMutation.mutate({
              batchId: batchId ?? '',
              data: values,
            });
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
              <Select
                label="상태"
                registration={register('status')}
                error={formState.errors.status}
                options={getNextActionStatuses(actionItem.status).map(
                  (status) => ({
                    label: statusLabels[status],
                    value: status,
                  }),
                )}
              />
            </>
          )}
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
          onSubmit={(values) => {
            createMutation.mutate({ data: values });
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
