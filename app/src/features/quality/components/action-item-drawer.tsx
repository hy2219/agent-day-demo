'use client';

import { Button } from '@repo/ui/button';
import {
  Form,
  FormDrawer,
  InputField,
  TextareaField,
} from '@repo/ui/form';
import { RefObject, useEffect } from 'react';

import {
  createActionItemInputSchema,
  useCreateActionItem,
} from '@/features/quality/api/create-action-item';

type ActionItemDrawerProps = {
  batchId: string | null;
  threshold: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusRef: RefObject<HTMLElement | null>;
};

export const ActionItemDrawer = ({
  batchId,
  threshold,
  open,
  onOpenChange,
  returnFocusRef,
}: ActionItemDrawerProps) => {
  const mutation = useCreateActionItem();
  const { reset } = mutation;

  useEffect(() => {
    if (open) reset();
  }, [open, reset]);

  return (
    <FormDrawer
      title="시정조치 등록"
      description="담당자와 조치 내용을 입력하면 상태는 열림으로 등록됩니다."
      open={open}
      onOpenChange={onOpenChange}
      isDone={mutation.isSuccess}
      returnFocusRef={returnFocusRef}
      closeLabel="닫기"
      submitButton={
        <Button
          form="create-action-item"
          type="submit"
          isLoading={mutation.isPending}
        >
          저장
        </Button>
      }
    >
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
          mutation.mutate({ data: values });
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
    </FormDrawer>
  );
};
