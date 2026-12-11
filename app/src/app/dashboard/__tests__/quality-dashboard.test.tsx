import { renderToString } from 'react-dom/server';
import { HttpResponse, http } from 'msw';
import { NextRequest } from 'next/server';
import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
} from '@tanstack/react-query';
import { afterEach, expect, test, vi } from 'vitest';

import { AppProvider } from '@/app/provider';
import { env } from '@/config/env';
import { getBatchesQueryOptions } from '@/features/quality/api/get-batches';
import { getSummaryQueryOptions } from '@/features/quality/api/get-summary';
import { createQualityReadFailureScenario } from '@/testing/mocks/handlers/quality';
import { server } from '@/testing/mocks/server';
import {
  createActionItem as seedActionItem,
  readActionItem,
  updateActionItem as seedUpdateActionItem,
} from '@/testing/mocks/action-items-store';
import {
  fireEvent,
  renderApp,
  screen,
  waitFor,
  within,
} from '@/testing/test-utils';

import { POST as createActionItem } from '../../api/action-items/route';
import { QualityDashboard } from '../_components/quality-dashboard';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

test('should prevent opening a new action on non-risk rows and show the ineligible batch message without creating a record', async () => {
  server.use(
    http.post('*/api/action-items', async () =>
      HttpResponse.json(
        {
          code: 'ACTION_ITEM_INELIGIBLE',
          message: '이 배치에는 새 시정조치를 등록할 수 없습니다.',
        },
        { status: 422 },
      ),
    ),
  );
  renderApp(<QualityDashboard />);

  const table = await screen.findByRole('table');
  const nonRiskRow = within(table)
    .getByRole('cell', { name: 'BATCH-0001' })
    .closest('tr') as HTMLElement;
  fireEvent.click(nonRiskRow);

  expect(nonRiskRow).not.toHaveAttribute('tabindex');
  expect(nonRiskRow).not.toHaveAttribute('aria-label');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(within(nonRiskRow).queryByRole('button')).toBeNull();

  const riskRow = within(table)
    .getByRole('cell', { name: 'BATCH-0003' })
    .closest('tr') as HTMLElement;
  fireEvent.click(riskRow);

  const drawer = await screen.findByRole('dialog', {
    name: '시정조치 등록',
  });
  fireEvent.change(within(drawer).getByLabelText('담당자'), {
    target: { value: '김 품질' },
  });
  fireEvent.change(within(drawer).getByLabelText('조치 내용'), {
    target: { value: '공정 조건을 재확인합니다.' },
  });
  fireEvent.click(within(drawer).getByRole('button', { name: '저장' }));

  expect(
    await within(drawer).findByText(
      '이 배치에는 새 시정조치를 등록할 수 없습니다.',
    ),
  ).toBeInTheDocument();
  expect(drawer).toBeInTheDocument();
  expect(within(drawer).getByLabelText('담당자')).toHaveValue('김 품질');
  expect(within(drawer).getByLabelText('조치 내용')).toHaveValue(
    '공정 조건을 재확인합니다.',
  );
  expect(await readActionItem('BATCH-0003')).toBeNull();
});

test('should open the action drawer from a risk batch row without inline row buttons, save a new action, and show the open badge', async () => {
  let releaseBatchRefetch: () => void = () => undefined;
  const batchRefetch = new Promise<void>((resolve) => {
    releaseBatchRefetch = resolve;
  });
  const scenario = createQualityReadFailureScenario({
    batchDelay: (_request, attempt) =>
      attempt === 2 ? batchRefetch : 0,
  });
  server.use(...scenario.handlers);
  const observedDrawerTitles: string[] = [];
  const observer = new MutationObserver(() => {
    const title = document.querySelector('[role="dialog"] h2')?.textContent;

    if (title) observedDrawerTitles.push(title);
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  renderApp(<QualityDashboard />);

  const table = await screen.findByRole('table');
  const riskCell = within(table).getByRole('cell', { name: 'BATCH-0003' });
  const riskRow = riskCell.closest('tr');
  expect(riskRow).not.toBeNull();
  expect(within(riskRow as HTMLElement).queryByRole('button')).toBeNull();
  expect(
    screen.getByText('클릭하여 시정조치 등록'),
  ).toBeInTheDocument();

  fireEvent.click(riskRow as HTMLElement);
  expect(
    await screen.findByRole('dialog', { name: '시정조치 등록' }),
  ).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('담당자'), {
    target: { value: '김 품질' },
  });
  fireEvent.change(screen.getByLabelText('조치 내용'), {
    target: { value: '공정 조건을 재확인합니다.' },
  });
  fireEvent.click(screen.getByRole('button', { name: '저장' }));

  await waitFor(() => expect(scenario.getBatchRequestCount(1, false)).toBe(2));
  expect(
    screen.getByRole('dialog', { name: '시정조치 등록' }),
  ).toBeInTheDocument();
  releaseBatchRefetch();

  await waitFor(() =>
    expect(
      screen.queryByRole('dialog', { name: '시정조치 등록' }),
    ).not.toBeInTheDocument(),
  );
  observer.disconnect();
  expect(observedDrawerTitles).not.toContain('시정조치 수정');
  expect(within(riskRow as HTMLElement).getByText('열림')).toBeInTheDocument();

  const secondRiskCell = screen.getByRole('cell', { name: 'BATCH-0007' });
  const secondRiskRow = secondRiskCell.closest('tr') as HTMLElement;
  fireEvent.click(secondRiskRow);

  const secondDrawer = await screen.findByRole('dialog', {
    name: '시정조치 등록',
  });
  expect(secondDrawer).toBeInTheDocument();
  expect(screen.getByLabelText('담당자')).toHaveValue('');
  expect(screen.getByLabelText('조치 내용')).toHaveValue('');

  fireEvent.click(screen.getByRole('button', { name: '닫기' }));
  await waitFor(() => expect(secondRiskRow).toHaveFocus());
});

test('should edit an existing action, advance status sequentially, and keep existing actions editable in the full list after falling below the threshold', async () => {
  await seedActionItem({
    batchId: 'BATCH-0003',
    assignee: '기존 담당자',
    content: '기존 조치 내용',
  });
  renderApp(<QualityDashboard />);

  let riskRow = (
    await screen.findByRole('cell', { name: 'BATCH-0003' })
  ).closest('tr') as HTMLElement;
  expect(within(riskRow).getByText('열림')).toBeInTheDocument();

  fireEvent.click(riskRow);
  let drawer = await screen.findByRole('dialog', {
    name: '시정조치 수정',
  });
  expect(within(drawer).getByLabelText('담당자')).toHaveValue(
    '기존 담당자',
  );
  expect(within(drawer).getByLabelText('조치 내용')).toHaveValue(
    '기존 조치 내용',
  );
  expect(within(drawer).getByLabelText('상태')).toHaveValue('open');

  fireEvent.change(within(drawer).getByLabelText('담당자'), {
    target: { value: '김 품질' },
  });
  fireEvent.change(within(drawer).getByLabelText('상태'), {
    target: { value: 'in_progress' },
  });
  fireEvent.click(within(drawer).getByRole('button', { name: '저장' }));

  await waitFor(() => expect(drawer).not.toBeInTheDocument());
  riskRow = screen
    .getByRole('cell', { name: 'BATCH-0003' })
    .closest('tr') as HTMLElement;
  expect(within(riskRow).getByText('진행')).toBeInTheDocument();

  fireEvent.change(screen.getByRole('textbox', { name: '경고 기준' }), {
    target: { value: '100' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: '경고 기준 저장' }),
  );
  const summary = await screen.findByRole('region', { name: '품질 요약' });
  expect(await within(summary).findByText('0')).toBeInTheDocument();

  const allBatchTable = await screen.findByRole('table');
  riskRow = within(allBatchTable)
    .getByRole('cell', { name: 'BATCH-0003' })
    .closest('tr') as HTMLElement;
  fireEvent.click(riskRow);
  drawer = await screen.findByRole('dialog', {
    name: '시정조치 수정',
  });
  expect(within(drawer).getByLabelText('상태')).toHaveValue('in_progress');
  fireEvent.change(within(drawer).getByLabelText('상태'), {
    target: { value: 'done' },
  });
  fireEvent.change(within(drawer).getByLabelText('조치 내용'), {
    target: { value: '완료 후 상세 내용 보완' },
  });
  fireEvent.click(within(drawer).getByRole('button', { name: '저장' }));

  await waitFor(() => expect(drawer).not.toBeInTheDocument());
  riskRow = screen
    .getByRole('cell', { name: 'BATCH-0003' })
    .closest('tr') as HTMLElement;
  expect(within(riskRow).getByText('완료')).toBeInTheDocument();
  expect(within(riskRow).queryByRole('button')).toBeNull();

  fireEvent.click(riskRow);
  drawer = await screen.findByRole('dialog', {
    name: '시정조치 수정',
  });
  expect(within(drawer).getByLabelText('상태')).toHaveValue('done');
  expect(within(drawer).getByLabelText('조치 내용')).toHaveValue(
    '완료 후 상세 내용 보완',
  );
});

test('should keep the drawer open and show Korean validation messages for blank required fields and invalid status transitions', async () => {
  await seedActionItem({
    batchId: 'BATCH-0007',
    assignee: '기존 담당자',
    content: '기존 조치 내용',
  });
  await seedUpdateActionItem('BATCH-0007', {
    assignee: '기존 담당자',
    content: '기존 조치 내용',
    status: 'in_progress',
    expectedVersion: 1,
  });
  server.use(
    http.patch('*/api/action-items/BATCH-0007', () =>
      HttpResponse.json(
        {
          code: 'ACTION_ITEM_INVALID_TRANSITION',
          message:
            '상태는 열림 → 진행 → 완료 순서로만 바꿀 수 있습니다.',
          detail: 'raw transition from done to in_progress',
        },
        { status: 422 },
      ),
    ),
  );
  renderApp(<QualityDashboard />);

  const table = await screen.findByRole('table');
  fireEvent.click(
    within(table)
      .getByRole('cell', { name: 'BATCH-0003' })
      .closest('tr') as HTMLElement,
  );
  const createDrawer = await screen.findByRole('dialog', {
    name: '시정조치 등록',
  });
  fireEvent.change(within(createDrawer).getByLabelText('담당자'), {
    target: { value: '   ' },
  });
  fireEvent.change(within(createDrawer).getByLabelText('조치 내용'), {
    target: { value: '   ' },
  });
  fireEvent.click(
    within(createDrawer).getByRole('button', { name: '저장' }),
  );

  expect(
    await within(createDrawer).findAllByText('필수 입력입니다.'),
  ).toHaveLength(2);
  expect(createDrawer).toBeInTheDocument();
  expect(within(createDrawer).getByLabelText('담당자')).toHaveValue(
    '   ',
  );
  expect(within(createDrawer).getByLabelText('조치 내용')).toHaveValue(
    '   ',
  );
  expect(await readActionItem('BATCH-0003')).toBeNull();

  fireEvent.click(
    within(createDrawer).getByRole('button', { name: '닫기' }),
  );
  await waitFor(() => expect(createDrawer).not.toBeInTheDocument());
  fireEvent.click(
    within(table)
      .getByRole('cell', { name: 'BATCH-0007' })
      .closest('tr') as HTMLElement,
  );
  const updateDrawer = await screen.findByRole('dialog', {
    name: '시정조치 수정',
  });
  const statusSelect = within(updateDrawer).getByLabelText('상태');
  expect(
    within(statusSelect).getAllByRole('option').map((option) =>
      option.textContent?.trim(),
    ),
  ).toEqual(['진행', '완료']);
  fireEvent.change(within(updateDrawer).getByLabelText('담당자'), {
    target: { value: '수정 담당자' },
  });
  fireEvent.change(within(updateDrawer).getByLabelText('조치 내용'), {
    target: { value: '측정된 입력값' },
  });
  fireEvent.click(
    within(updateDrawer).getByRole('button', { name: '저장' }),
  );

  expect(
    await within(updateDrawer).findByText(
      '시정조치를 저장하지 못했습니다. 다시 시도해 주세요.',
    ),
  ).toBeInTheDocument();
  expect(updateDrawer).toBeInTheDocument();
  expect(within(updateDrawer).getByLabelText('담당자')).toHaveValue(
    '수정 담당자',
  );
  expect(within(updateDrawer).getByLabelText('조치 내용')).toHaveValue(
    '측정된 입력값',
  );
  expect(within(updateDrawer).getByLabelText('상태')).toHaveValue(
    'in_progress',
  );
  expect(
    within(updateDrawer).queryByText(
      'raw transition from done to in_progress',
    ),
  ).not.toBeInTheDocument();
});

test('should preserve update drafts across repeated conflicts and resave deliberately from each latest version', async () => {
  await seedActionItem({
    batchId: 'BATCH-0007',
    assignee: '기존 담당자',
    content: '기존 조치 내용',
  });
  const updateRequests: Array<{
    batchId: string;
    assignee: string;
    content: string;
    status: string;
    expectedVersion: number;
  }> = [];
  const updateLatest = {
    batchId: 'BATCH-0007',
    assignee: '다른 탭 담당자',
    content: '다른 탭 조치',
    status: 'in_progress',
    version: 2,
    updatedAt: '2026-12-11T08:10:00.000Z',
  };
  const latestAfterSecondConflict = {
    ...updateLatest,
    assignee: '세 번째 탭 담당자',
    content: '세 번째 탭 조치',
    status: 'done',
    version: 3,
    updatedAt: '2026-12-11T08:11:00.000Z',
  };
  let updateAttempt = 0;
  server.use(
    http.patch(
      '*/api/action-items/:batchId',
      async ({ params, request }) => {
        updateAttempt += 1;
        const body = (await request.json()) as {
          assignee: string;
          content: string;
          status: string;
          expectedVersion: number;
        };
        updateRequests.push({
          batchId: String(params.batchId),
          ...body,
        });

        if (updateAttempt === 1) {
          return HttpResponse.json(
            { detail: 'atomic rename failed on private disk path' },
            { status: 503 },
          );
        }
        if (updateAttempt === 2) {
          return HttpResponse.json(
            {
              code: 'ACTION_ITEM_CONFLICT',
              message:
                '다른 사용자가 먼저 시정조치를 저장했습니다. 최신 기록을 확인하세요.',
              latestActionItem: updateLatest,
            },
            { status: 409 },
          );
        }
        if (updateAttempt === 3) {
          return HttpResponse.json(
            {
              code: 'ACTION_ITEM_CONFLICT',
              message:
                '다른 사용자가 먼저 시정조치를 저장했습니다. 최신 기록을 확인하세요.',
              latestActionItem: latestAfterSecondConflict,
            },
            { status: 409 },
          );
        }
        return HttpResponse.json({
          ...latestAfterSecondConflict,
          assignee: body.assignee,
          content: body.content,
          version: latestAfterSecondConflict.version + 1,
          status: body.status,
        });
      },
    ),
    http.post('*/api/action-items', () =>
      HttpResponse.json(
        {
          code: 'ACTION_ITEM_CONFLICT',
          message:
            '다른 사용자가 먼저 시정조치를 저장했습니다. 최신 기록을 확인하세요.',
          latestActionItem: {
            batchId: 'BATCH-0003',
            assignee: '완료 담당자',
            content: '이미 완료한 조치',
            status: 'done',
            version: 8,
            updatedAt: '2026-12-11T08:12:00.000Z',
          },
        },
        { status: 409 },
      ),
    ),
  );
  renderApp(<QualityDashboard />);

  const table = await screen.findByRole('table');
  fireEvent.click(
    within(table)
      .getByRole('cell', { name: 'BATCH-0007' })
      .closest('tr') as HTMLElement,
  );
  const updateDrawer = await screen.findByRole('dialog', {
    name: '시정조치 수정',
  });
  fireEvent.change(within(updateDrawer).getByLabelText('담당자'), {
    target: { value: '내 초안 담당자' },
  });
  fireEvent.change(within(updateDrawer).getByLabelText('조치 내용'), {
    target: { value: '내 초안 조치 내용' },
  });
  fireEvent.change(within(updateDrawer).getByLabelText('상태'), {
    target: { value: 'in_progress' },
  });
  fireEvent.click(
    within(updateDrawer).getByRole('button', { name: '저장' }),
  );

  await waitFor(() => expect(updateAttempt).toBe(1));
  expect(updateDrawer).toBeInTheDocument();
  expect(within(updateDrawer).getByLabelText('담당자')).toHaveValue(
    '내 초안 담당자',
  );
  expect(within(updateDrawer).getByLabelText('조치 내용')).toHaveValue(
    '내 초안 조치 내용',
  );
  expect(screen.queryByText(/저장했습니다/)).not.toBeInTheDocument();
  expect(
    screen.queryByText('atomic rename failed on private disk path'),
  ).not.toBeInTheDocument();

  fireEvent.focus(window);
  await waitFor(() => expect(updateDrawer).toBeInTheDocument());
  expect(within(updateDrawer).getByLabelText('담당자')).toHaveValue(
    '내 초안 담당자',
  );
  expect(within(updateDrawer).getByLabelText('조치 내용')).toHaveValue(
    '내 초안 조치 내용',
  );

  fireEvent.click(
    within(updateDrawer).getByRole('button', { name: '저장' }),
  );

  expect(
    await within(updateDrawer).findByText(
      '다른 사용자가 먼저 시정조치를 저장했습니다. 최신 기록을 확인하세요.',
    ),
  ).toBeInTheDocument();
  expect(within(updateDrawer).getByText('다른 탭 담당자')).toBeInTheDocument();
  expect(within(updateDrawer).getByText('다른 탭 조치')).toBeInTheDocument();
  expect(within(updateDrawer).getByText('진행')).toBeInTheDocument();
  expect(within(updateDrawer).getByLabelText('담당자')).toHaveValue(
    '내 초안 담당자',
  );
  expect(within(updateDrawer).getByLabelText('조치 내용')).toHaveValue(
    '내 초안 조치 내용',
  );
  expect(within(updateDrawer).getByRole('button', { name: '저장' })).toBeDisabled();

  fireEvent.click(
    within(updateDrawer).getByRole('button', { name: '저장' }),
  );
  expect(updateAttempt).toBe(2);
  fireEvent.click(
    within(updateDrawer).getByRole('button', {
      name: '최신 기록을 기준으로 다시 저장',
    }),
  );

  expect(
    await within(updateDrawer).findByText('세 번째 탭 담당자'),
  ).toBeInTheDocument();
  expect(within(updateDrawer).getByText('세 번째 탭 조치')).toBeInTheDocument();
  expect(within(updateDrawer).getByText('완료')).toBeInTheDocument();
  expect(updateRequests.at(-1)?.expectedVersion).toBe(2);
  expect(within(updateDrawer).getByLabelText('담당자')).toHaveValue(
    '내 초안 담당자',
  );
  expect(within(updateDrawer).getByLabelText('조치 내용')).toHaveValue(
    '내 초안 조치 내용',
  );
  expect(within(updateDrawer).getByRole('button', { name: '저장' })).toBeDisabled();
  fireEvent.change(within(updateDrawer).getByLabelText('상태'), {
    target: { value: 'done' },
  });
  fireEvent.click(
    within(updateDrawer).getByRole('button', {
      name: '최신 기록을 기준으로 다시 저장',
    }),
  );

  await waitFor(() => expect(updateDrawer).not.toBeInTheDocument());
  expect(updateRequests).toHaveLength(4);
  expect(updateRequests[2]).toMatchObject({ expectedVersion: 2 });
  expect(updateRequests[3]).toMatchObject({
    expectedVersion: 3,
    status: 'done',
  });

  fireEvent.click(
    screen
      .getByRole('cell', { name: 'BATCH-0003' })
      .closest('tr') as HTMLElement,
  );
  const createDrawer = await screen.findByRole('dialog', {
    name: '시정조치 등록',
  });
  fireEvent.change(within(createDrawer).getByLabelText('담당자'), {
    target: { value: '새 초안 담당자' },
  });
  fireEvent.change(within(createDrawer).getByLabelText('조치 내용'), {
    target: { value: '새 초안 조치' },
  });
  fireEvent.click(
    within(createDrawer).getByRole('button', { name: '저장' }),
  );

  expect(
    await within(createDrawer).findByText('완료 담당자'),
  ).toBeInTheDocument();
  expect(within(createDrawer).getByText('이미 완료한 조치')).toBeInTheDocument();
  expect(within(createDrawer).getByText('완료')).toBeInTheDocument();
  expect(within(createDrawer).getByLabelText('담당자')).toHaveValue(
    '새 초안 담당자',
  );
  expect(within(createDrawer).getByLabelText('조치 내용')).toHaveValue(
    '새 초안 조치',
  );
  expect(within(createDrawer).getByRole('button', { name: '저장' })).toBeDisabled();

  fireEvent.click(
    within(createDrawer).getByRole('button', {
      name: '최신 기록을 기준으로 다시 저장',
    }),
  );

  await waitFor(() => expect(createDrawer).not.toBeInTheDocument());
  expect(updateRequests.at(-1)).toEqual({
    batchId: 'BATCH-0003',
    assignee: '새 초안 담당자',
    content: '새 초안 조치',
    status: 'done',
    expectedVersion: 8,
  });
});

test('should preserve draft input on storage error for retry and show the latest record on conflict before optional deliberate resave', async () => {
  const firstLatest = {
    batchId: 'BATCH-0003',
    assignee: '다른 탭 담당자',
    content: '다른 탭 조치',
    status: 'open' as const,
    version: 4,
    updatedAt: '2026-12-11T08:12:00.000Z',
  };
  const secondLatest = {
    ...firstLatest,
    assignee: '세 번째 탭 담당자',
    content: '세 번째 탭 조치',
    status: 'in_progress' as const,
    version: 5,
    updatedAt: '2026-12-11T08:13:00.000Z',
  };
  const updateRequests: Array<{
    status: string;
    expectedVersion: number;
  }> = [];
  let patchAttempt = 0;
  server.use(
    http.post('*/api/action-items', () =>
      HttpResponse.json(
        {
          code: 'ACTION_ITEM_CONFLICT',
          message:
            '다른 사용자가 먼저 시정조치를 저장했습니다. 최신 기록을 확인하세요.',
          latestActionItem: firstLatest,
        },
        { status: 409 },
      ),
    ),
    http.patch('*/api/action-items/:batchId', async ({ request }) => {
      patchAttempt += 1;
      const body = (await request.json()) as {
        assignee: string;
        content: string;
        status: string;
        expectedVersion: number;
      };
      updateRequests.push({
        status: body.status,
        expectedVersion: body.expectedVersion,
      });

      if (patchAttempt === 1) {
        return HttpResponse.json(
          {
            code: 'ACTION_ITEM_CONFLICT',
            message:
              '다른 사용자가 먼저 시정조치를 저장했습니다. 최신 기록을 확인하세요.',
            latestActionItem: secondLatest,
          },
          { status: 409 },
        );
      }

      return HttpResponse.json({
        ...secondLatest,
        assignee: body.assignee,
        content: body.content,
        status: body.status,
        version: secondLatest.version + 1,
      });
    }),
  );
  renderApp(<QualityDashboard />);

  const row = (
    await screen.findByRole('cell', { name: 'BATCH-0003' })
  ).closest('tr') as HTMLElement;
  fireEvent.click(row);
  const drawer = await screen.findByRole('dialog', {
    name: '시정조치 등록',
  });
  fireEvent.change(within(drawer).getByLabelText('담당자'), {
    target: { value: '내 초안 담당자' },
  });
  fireEvent.change(within(drawer).getByLabelText('조치 내용'), {
    target: { value: '내 초안 조치' },
  });
  fireEvent.click(within(drawer).getByRole('button', { name: '저장' }));

  expect(
    await within(drawer).findByText('다른 탭 담당자'),
  ).toBeInTheDocument();
  expect(within(drawer).getByLabelText('담당자')).toHaveValue(
    '내 초안 담당자',
  );
  expect(within(drawer).getByLabelText('조치 내용')).toHaveValue(
    '내 초안 조치',
  );
  expect(within(drawer).getByRole('button', { name: '저장' })).toBeDisabled();

  fireEvent.click(
    within(drawer).getByRole('button', {
      name: '최신 기록을 기준으로 다시 저장',
    }),
  );

  expect(
    await within(drawer).findByText('세 번째 탭 담당자'),
  ).toBeInTheDocument();
  expect(within(drawer).getByLabelText('담당자')).toHaveValue(
    '내 초안 담당자',
  );
  expect(within(drawer).getByLabelText('조치 내용')).toHaveValue(
    '내 초안 조치',
  );
  expect(updateRequests).toEqual([
    { status: 'open', expectedVersion: 4 },
  ]);

  fireEvent.click(
    within(drawer).getByRole('button', {
      name: '최신 기록을 기준으로 다시 저장',
    }),
  );

  await waitFor(() => expect(drawer).not.toBeInTheDocument());
  expect(updateRequests).toEqual([
    { status: 'open', expectedVersion: 4 },
    { status: 'in_progress', expectedVersion: 5 },
  ]);
});

test('should retain the latest conflict snapshot and create draft when a deliberate resave transiently fails and is retried', async () => {
  const latest = {
    batchId: 'BATCH-0003',
    assignee: '최신 담당자',
    content: '최신 조치',
    status: 'in_progress' as const,
    version: 6,
    updatedAt: '2026-12-11T08:14:00.000Z',
  };
  const updateVersions: number[] = [];
  let patchAttempt = 0;
  server.use(
    http.post('*/api/action-items', () =>
      HttpResponse.json(
        {
          code: 'ACTION_ITEM_CONFLICT',
          message:
            '다른 사용자가 먼저 시정조치를 저장했습니다. 최신 기록을 확인하세요.',
          latestActionItem: latest,
        },
        { status: 409 },
      ),
    ),
    http.patch('*/api/action-items/:batchId', async ({ request }) => {
      patchAttempt += 1;
      const body = (await request.json()) as {
        assignee: string;
        content: string;
        status: string;
        expectedVersion: number;
      };
      updateVersions.push(body.expectedVersion);

      if (patchAttempt === 1) {
        return HttpResponse.json(
          { message: 'private storage outage' },
          { status: 503 },
        );
      }

      return HttpResponse.json({
        ...latest,
        assignee: body.assignee,
        content: body.content,
        status: body.status,
        version: latest.version + 1,
      });
    }),
  );
  renderApp(<QualityDashboard />);

  fireEvent.click(
    (
      await screen.findByRole('cell', { name: 'BATCH-0003' })
    ).closest('tr') as HTMLElement,
  );
  const drawer = await screen.findByRole('dialog', {
    name: '시정조치 등록',
  });
  fireEvent.change(within(drawer).getByLabelText('담당자'), {
    target: { value: '보존할 초안 담당자' },
  });
  fireEvent.change(within(drawer).getByLabelText('조치 내용'), {
    target: { value: '보존할 초안 조치' },
  });
  fireEvent.click(within(drawer).getByRole('button', { name: '저장' }));
  await within(drawer).findByText('최신 담당자', { selector: 'dd' });
  fireEvent.click(
    within(drawer).getByRole('button', {
      name: '최신 기록을 기준으로 다시 저장',
    }),
  );

  expect(
    await within(drawer).findByText(
      '시정조치를 저장하지 못했습니다. 다시 시도해 주세요.',
    ),
  ).toBeInTheDocument();
  expect(
    within(drawer).getByText('최신 담당자', { selector: 'dd' }),
  ).toBeInTheDocument();
  expect(within(drawer).getByText('최신 조치')).toBeInTheDocument();
  expect(within(drawer).getByLabelText('담당자')).toHaveValue(
    '보존할 초안 담당자',
  );
  expect(within(drawer).getByLabelText('조치 내용')).toHaveValue(
    '보존할 초안 조치',
  );
  expect(updateVersions).toEqual([6]);

  fireEvent.click(
    within(drawer).getByRole('button', {
      name: '최신 기록을 기준으로 다시 저장',
    }),
  );

  await waitFor(() => expect(drawer).not.toBeInTheDocument());
  expect(updateVersions).toEqual([6, 6]);
});

test('should preserve an actually invalid stale status until a valid option is selected for deliberate resave', async () => {
  await seedActionItem({
    batchId: 'BATCH-0007',
    assignee: '기존 담당자',
    content: '기존 조치',
  });
  const latest = {
    batchId: 'BATCH-0007',
    assignee: '완료한 담당자',
    content: '완료한 조치',
    status: 'done' as const,
    version: 9,
    updatedAt: '2026-12-11T08:15:00.000Z',
  };
  const updateRequests: Array<{ status: string; expectedVersion: number }> =
    [];
  server.use(
    http.patch('*/api/action-items/:batchId', async ({ request }) => {
      const body = (await request.json()) as {
        status: string;
        expectedVersion: number;
      };
      updateRequests.push({
        status: body.status,
        expectedVersion: body.expectedVersion,
      });

      return updateRequests.length === 1
        ? HttpResponse.json(
            {
              code: 'ACTION_ITEM_CONFLICT',
              message:
                '다른 사용자가 먼저 시정조치를 저장했습니다. 최신 기록을 확인하세요.',
              latestActionItem: latest,
            },
            { status: 409 },
          )
        : HttpResponse.json({ ...latest, ...body, version: 10 });
    }),
  );
  renderApp(<QualityDashboard />);

  fireEvent.click(
    (
      await screen.findByRole('cell', { name: 'BATCH-0007' })
    ).closest('tr') as HTMLElement,
  );
  const drawer = await screen.findByRole('dialog', {
    name: '시정조치 수정',
  });
  fireEvent.change(within(drawer).getByLabelText('상태'), {
    target: { value: 'open' },
  });
  fireEvent.click(within(drawer).getByRole('button', { name: '저장' }));

  expect(
    await within(drawer).findByText('완료한 담당자'),
  ).toBeInTheDocument();
  expect(within(drawer).getByLabelText('상태')).toHaveValue('open');
  fireEvent.click(
    within(drawer).getByRole('button', {
      name: '최신 기록을 기준으로 다시 저장',
    }),
  );

  expect(
    await within(drawer).findByText(
      '상태는 최신 기록에서 선택할 수 있는 값이어야 합니다.',
    ),
  ).toBeInTheDocument();
  expect(updateRequests).toEqual([
    { status: 'open', expectedVersion: 1 },
  ]);
  expect(within(drawer).getByLabelText('상태')).toHaveValue('open');

  fireEvent.change(within(drawer).getByLabelText('상태'), {
    target: { value: 'done' },
  });
  fireEvent.click(
    within(drawer).getByRole('button', {
      name: '최신 기록을 기준으로 다시 저장',
    }),
  );

  await waitFor(() => expect(drawer).not.toBeInTheDocument());
  expect(updateRequests.at(-1)).toEqual({
    status: 'done',
    expectedVersion: 9,
  });
});

test('should not forward incoming request headers to the loopback action-item stand-in', async () => {
  let forwardedHeaders: Headers | undefined;
  server.use(
    http.post(
      `${env.STANDIN_API_URL}/api/action-items`,
      ({ request }) => {
        forwardedHeaders = request.headers;

        return HttpResponse.json(
          {
            batchId: 'BATCH-0007',
            assignee: '김 품질',
            content: '공정 조건을 재확인합니다.',
            status: 'open',
            version: 1,
            updatedAt: '2026-12-11T08:00:00.000Z',
          },
          { status: 201 },
        );
      },
    ),
  );

  const response = await createActionItem(
    new NextRequest('http://localhost/api/action-items', {
      method: 'POST',
      headers: {
        authorization: 'Bearer external-context',
        cookie: 'outer-session=private',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        batchId: 'BATCH-0007',
        assignee: '김 품질',
        content: '공정 조건을 재확인합니다.',
        threshold: 4.5,
      }),
    }),
  );

  expect(response.status).toBe(201);
  expect(forwardedHeaders?.get('cookie')).toBeNull();
  expect(forwardedHeaders?.get('authorization')).toBeNull();
});

test('should render four summary cards and the first twenty batches on initial load', async () => {
  renderApp(<QualityDashboard />);

  const summary = await screen.findByRole('region', { name: '품질 요약' });
  await within(summary).findByRole('heading', { name: '전체 배치 수' });

  expect(
    within(summary).getByRole('heading', { name: '전체 배치 수' }),
  ).toBeInTheDocument();
  expect(within(summary).getByText('3,240')).toBeInTheDocument();
  expect(
    within(summary).getByRole('heading', { name: '평균 불량률' }),
  ).toBeInTheDocument();
  expect(within(summary).getByText('2.75%')).toBeInTheDocument();
  expect(
    within(summary).getByRole('heading', { name: '위험 배치 수' }),
  ).toBeInTheDocument();
  expect(within(summary).getByText('376')).toBeInTheDocument();
  expect(
    within(summary).getByRole('heading', {
      name: '평균 다운타임 비율',
    }),
  ).toBeInTheDocument();
  expect(within(summary).getByText('2.50%')).toBeInTheDocument();

  const batchList = await screen.findByRole('region', {
    name: '배치 품질 목록',
  });
  const table = within(batchList).getByRole('table');
  const rows = within(table).getAllByRole('row');

  expect(rows).toHaveLength(21);
  expect(
    within(rows[1]).getByRole('cell', { name: 'BATCH-0001' }),
  ).toBeInTheDocument();
  expect(
    within(rows[20]).getByRole('cell', { name: 'BATCH-0020' }),
  ).toBeInTheDocument();
});

test('should paginate twenty batches per page, filter risk-only batches from page one, and highlight risk batches with dynamic precision', async () => {
  renderApp(<QualityDashboard />);

  let batchList = await screen.findByRole('region', {
    name: '배치 품질 목록',
  });

  let table = within(batchList).getByRole('table');
  expect(within(table).getAllByRole('row')).toHaveLength(21);
  expect(
    within(table).getByRole('cell', { name: 'BATCH-0001' }),
  ).toBeInTheDocument();
  expect(
    within(table).getByRole('cell', { name: 'BATCH-0020' }),
  ).toBeInTheDocument();

  fireEvent.click(
    within(batchList).getByRole('link', { name: '다음 쪽' }),
  );

  expect(
    await screen.findByRole('cell', { name: 'BATCH-0021' }),
  ).toBeInTheDocument();
  batchList = screen.getByRole('region', { name: '배치 품질 목록' });
  table = screen.getByRole('table');
  expect(within(table).getAllByRole('row')).toHaveLength(21);
  expect(
    within(table).getByRole('cell', { name: 'BATCH-0040' }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('cell', { name: 'BATCH-0001' }),
  ).not.toBeInTheDocument();

  fireEvent.click(
    screen.getByRole('switch', { name: '위험 배치만' }),
  );

  expect(
    await screen.findByRole('cell', { name: 'BATCH-0003' }),
  ).toBeInTheDocument();
  batchList = screen.getByRole('region', { name: '배치 품질 목록' });
  table = screen.getByRole('table');
  const firstRiskPageRows = within(table).getAllByRole('row');

  expect(firstRiskPageRows).toHaveLength(21);
  expect(
    within(table).queryByRole('cell', { name: 'BATCH-0001' }),
  ).not.toBeInTheDocument();
  expect(within(firstRiskPageRows[1]).getByText('위험')).toBeInTheDocument();
  expect(firstRiskPageRows[1]).toHaveClass('bg-destructive/10');

  fireEvent.click(
    within(batchList).getByRole('link', { name: '다음 쪽' }),
  );

  expect(
    await screen.findByRole('cell', { name: 'BATCH-0291' }),
  ).toBeInTheDocument();
  table = screen.getByRole('table');
  const boundaryRow = within(table).getByRole('row', {
    name: /BATCH-0291/,
  });

  expect(within(boundaryRow).getByText('4.504%')).toBeInTheDocument();
  expect(within(boundaryRow).getByText('위험')).toBeInTheDocument();
  expect(boundaryRow).toHaveClass('bg-destructive/10');
});

test('should persist a valid warning threshold across reloads and reject invalid threshold input', async () => {
  localStorage.clear();
  const firstRender = renderApp(<QualityDashboard />);

  expect(await screen.findByText('376')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('switch', { name: '위험 배치만' }));
  expect(
    await screen.findByRole('cell', { name: 'BATCH-0003' }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: '다음 쪽' }));
  expect(
    await screen.findByRole('cell', { name: 'BATCH-0121' }),
  ).toBeInTheDocument();

  const thresholdInput = screen.getByRole('textbox', { name: '경고 기준' });
  fireEvent.change(thresholdInput, { target: { value: '4.75' } });
  fireEvent.click(
    screen.getByRole('button', { name: '경고 기준 저장' }),
  );

  expect(await screen.findByText('195')).toBeInTheDocument();
  expect(screen.getByRole('switch', { name: '위험 배치만' })).toBeChecked();
  expect(
    await screen.findByRole('cell', { name: 'BATCH-0007' }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('cell', { name: 'BATCH-0121' }),
  ).not.toBeInTheDocument();

  fireEvent.change(thresholdInput, { target: { value: 'not-a-number' } });
  fireEvent.click(
    screen.getByRole('button', { name: '경고 기준 저장' }),
  );

  expect(
    await screen.findByText('0~100 사이의 숫자를 입력해 주세요.'),
  ).toBeInTheDocument();
  expect(screen.getByText('195')).toBeInTheDocument();
  expect(
    screen.getByRole('cell', { name: 'BATCH-0007' }),
  ).toBeInTheDocument();

  firstRender.unmount();
  renderApp(<QualityDashboard />);

  const restoredSummary = await screen.findByRole('region', {
    name: '품질 요약',
  });
  expect(
    await within(restoredSummary).findByText('195'),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('textbox', { name: '경고 기준' }),
  ).toHaveValue('4.75');
});

test('should show the empty risk-batch message when no batches exceed the threshold and restore the full list when cleared', async () => {
  localStorage.setItem('quality-dashboard.warning-threshold', '100');
  renderApp(<QualityDashboard />);

  const batchList = await screen.findByRole('region', {
    name: '배치 품질 목록',
  });
  const riskOnly = screen.getByRole('switch', { name: '위험 배치만' });
  fireEvent.click(riskOnly);

  expect(
    await screen.findByText(
      '현재 기준에 해당하는 위험 배치가 없습니다.',
    ),
  ).toBeInTheDocument();
  expect(within(batchList).queryByRole('table')).not.toBeInTheDocument();
  expect(riskOnly).toBeChecked();

  fireEvent.click(riskOnly);

  const table = await within(batchList).findByRole('table');
  expect(within(table).getAllByRole('row')).toHaveLength(21);
  expect(
    within(table).getByRole('cell', { name: 'BATCH-0001' }),
  ).toBeInTheDocument();
  expect(
    within(table).getByRole('cell', { name: 'BATCH-0020' }),
  ).toBeInTheDocument();
});

test('should synchronize the saved warning threshold input after SSR hydration', async () => {
  localStorage.setItem('quality-dashboard.warning-threshold', '4.75');
  const queryClient = new QueryClient();

  await Promise.all([
    queryClient.prefetchQuery(getBatchesQueryOptions()),
    queryClient.prefetchQuery(getSummaryQueryOptions()),
  ]);
  const dashboard = (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <QualityDashboard />
    </HydrationBoundary>
  );
  const container = document.createElement('div');

  document.body.append(container);
  container.innerHTML = renderToString(
    <AppProvider>{dashboard}</AppProvider>,
  );
  renderApp(dashboard, { container, hydrate: true });

  const summary = await screen.findByRole('region', { name: '품질 요약' });
  expect(await within(summary).findByText('195')).toBeInTheDocument();
  expect(
    screen.getByRole('textbox', { name: '경고 기준' }),
  ).toHaveValue('4.75');
});

test('should report when an applied warning threshold cannot be persisted', async () => {
  renderApp(<QualityDashboard />);
  await screen.findByRole('heading', { name: '전체 배치 수' });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('Storage unavailable');
  });

  fireEvent.change(screen.getByRole('textbox', { name: '경고 기준' }), {
    target: { value: '4.75' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: '경고 기준 저장' }),
  );

  expect(
    await screen.findByText(
      '경고 기준을 적용했지만 이 브라우저에 저장하지 못했습니다.',
    ),
  ).toBeInTheDocument();
  expect(await screen.findByText('195')).toBeInTheDocument();
});

test('should retry both failed initial quality reads instead of showing false values', async () => {
  let releaseRetry: () => void = () => undefined;
  const retryDelay = new Promise<void>((resolve) => {
    releaseRetry = resolve;
  });
  const scenario = createQualityReadFailureScenario({
    shouldFailSummary: (_request, attempt) => attempt < 3,
    shouldFailBatches: (_request, attempt) => attempt < 3,
    summaryDelay: (_request, attempt) =>
      attempt === 2 ? retryDelay : 0,
    batchDelay: (_request, attempt) =>
      attempt === 2 ? retryDelay : 0,
  });
  server.use(...scenario.handlers);

  renderApp(<QualityDashboard />);

  const initialError = await screen.findByText(
    '배치 품질 정보를 불러오지 못했습니다.',
  );
  const initialAlert = initialError.closest(
    '[role="alert"]',
  ) as HTMLElement;
  expect(initialAlert).toBeInTheDocument();
  expect(
    screen.queryByRole('heading', { name: '전체 배치 수' }),
  ).not.toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();

  const retry = screen.getByRole('button', { name: '다시 시도' });
  fireEvent.click(retry);
  fireEvent.click(retry);

  await waitFor(() => {
    expect(scenario.getSummaryRequestCount()).toBe(2);
    expect(scenario.getBatchRequestCount(1, false)).toBe(2);
  });
  expect(
    screen
      .getByText('배치 품질 정보를 불러오지 못했습니다.')
      .closest('[role="alert"]'),
  ).toBe(initialAlert);
  expect(retry).toBeDisabled();
  expect(
    screen.queryByRole('heading', { name: '전체 배치 수' }),
  ).not.toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();

  releaseRetry();

  await waitFor(() => expect(retry).toBeEnabled());
  expect(
    screen
      .getByText('배치 품질 정보를 불러오지 못했습니다.')
      .closest('[role="alert"]'),
  ).toBe(initialAlert);

  fireEvent.click(retry);

  expect(
    await screen.findByRole('cell', { name: 'BATCH-0001' }),
  ).toBeInTheDocument();
  expect(screen.getByText('3,240')).toBeInTheDocument();
  expect(scenario.getSummaryRequestCount()).toBe(3);
  expect(scenario.getBatchRequestCount(1, false)).toBe(3);
  expect(
    screen.queryByText('배치 품질 정보를 불러오지 못했습니다.'),
  ).not.toBeInTheDocument();
});

test('should keep healthy batches visible while retrying only a failed summary read', async () => {
  const scenario = createQualityReadFailureScenario({
    shouldFailSummary: (_request, attempt) => attempt === 1,
  });
  server.use(...scenario.handlers);

  renderApp(<QualityDashboard />);

  const summary = await screen.findByRole('region', {
    name: '품질 요약',
  });
  const batchList = await screen.findByRole('region', {
    name: '배치 품질 목록',
  });

  expect(within(summary).getByRole('alert')).toBeInTheDocument();
  expect(
    within(summary).queryByRole('heading', { name: '전체 배치 수' }),
  ).not.toBeInTheDocument();
  const table = within(batchList).getByRole('table');
  expect(within(table).getAllByRole('row')).toHaveLength(21);
  expect(
    within(table).getByRole('cell', { name: 'BATCH-0001' }),
  ).toBeInTheDocument();
  expect(
    within(table).getByRole('cell', { name: 'BATCH-0020' }),
  ).toBeInTheDocument();

  fireEvent.click(
    within(summary).getByRole('button', { name: '다시 시도' }),
  );

  expect(
    await within(summary).findByRole('heading', {
      name: '전체 배치 수',
    }),
  ).toBeInTheDocument();
  expect(within(table).getAllByRole('row')).toHaveLength(21);
  expect(scenario.getSummaryRequestCount()).toBe(2);
  expect(scenario.getBatchRequestCount(1, false)).toBe(1);
});

test('should show the error fallback without zero placeholders and preserve current filter and page on retry', async () => {
  const failedPage = (request: Request) => {
    const url = new URL(request.url);

    return (
      url.searchParams.get('page') === '2' &&
      url.searchParams.get('riskOnly') === 'true'
    );
  };
  const scenario = createQualityReadFailureScenario({
    shouldFailBatches: (request, attempt) =>
      failedPage(request) && attempt === 1,
    batchDelay: (request) => (failedPage(request) ? 75 : 0),
  });
  server.use(...scenario.handlers);

  renderApp(<QualityDashboard />);

  await screen.findByRole('cell', { name: 'BATCH-0001' });
  const riskOnly = screen.getByRole('switch', { name: '위험 배치만' });
  fireEvent.click(riskOnly);
  await screen.findByRole('cell', { name: 'BATCH-0003' });

  fireEvent.click(screen.getByRole('link', { name: '다음 쪽' }));

  expect(await screen.findByText('Loading')).toBeInTheDocument();
  expect(
    screen.queryByRole('cell', { name: 'BATCH-0003' }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByText('현재 기준에 해당하는 위험 배치가 없습니다.'),
  ).not.toBeInTheDocument();
  expect(
    await screen.findByText('배치 품질 정보를 불러오지 못했습니다.'),
  ).toBeInTheDocument();
  expect(screen.getByRole('region', { name: '품질 요약' })).toBeInTheDocument();
  expect(
    within(screen.getByRole('region', { name: '품질 요약' })).getByText(
      '376',
    ),
  ).toBeInTheDocument();
  expect(riskOnly).toBeChecked();
  expect(
    within(screen.getByRole('region', { name: '배치 품질 목록' }))
      .queryAllByRole('row'),
  ).toHaveLength(0);

  fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));

  expect(
    await screen.findByRole('cell', { name: 'BATCH-0121' }),
  ).toBeInTheDocument();
  expect(riskOnly).toBeChecked();
  expect(
    screen.getByRole('link', { name: '2' }),
  ).toHaveAttribute('aria-current', 'page');
  expect(scenario.getBatchRequestCount(2, true)).toBe(2);
});
