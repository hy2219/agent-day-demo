import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { HttpResponse, http } from 'msw';
import { NextRequest } from 'next/server';
import { expect, test } from 'vitest';

import { env } from '@/config/env';
import { server } from '@/testing/mocks/server';
import {
  createActionItemsStore,
  getActionItemsStorePathForTest,
  readActionItem,
  reloadActionItemsStoreForTest,
} from '@/testing/mocks/action-items-store';

import { GET as getBatches } from '../../batches/route';
import { PATCH as updateActionItem } from '../[batchId]/route';
import * as actionItemByBatchRoute from '../[batchId]/route';
import { POST as createActionItem } from '../route';
import * as actionItemRoute from '../route';

test('should serialize concurrent creates and updates on the same batch and return 409 with the latest record instead of blindly overwriting', async () => {
  const concurrentCreateResponses = await Promise.all([
    createActionItem(
      new NextRequest('http://localhost/api/action-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchId: 'BATCH-0003',
          assignee: '첫 등록 담당자',
          content: '첫 등록 조치',
          threshold: 4.5,
        }),
      }),
    ),
    createActionItem(
      new NextRequest('http://localhost/api/action-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchId: 'BATCH-0003',
          assignee: '경쟁 등록 담당자',
          content: '경쟁 등록 조치',
          threshold: 4.5,
        }),
      }),
    ),
  ]);
  const created = await concurrentCreateResponses
    .find(({ status }) => status === 201)!
    .clone()
    .json();
  const createConflict = await concurrentCreateResponses
    .find(({ status }) => status === 409)!
    .json();

  expect(concurrentCreateResponses.map(({ status }) => status).sort()).toEqual([
    201, 409,
  ]);
  expect(createConflict).toStrictEqual({
    code: 'ACTION_ITEM_CONFLICT',
    message: '다른 사용자가 먼저 시정조치를 저장했습니다. 최신 기록을 확인하세요.',
    latestActionItem: created,
  });

  const concurrentUpdateResponses = await Promise.all([
    updateActionItem(
      new NextRequest('http://localhost/api/action-items/BATCH-0003', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assignee: '첫 수정 담당자',
          content: '첫 수정 조치',
          status: 'in_progress',
          expectedVersion: created.version,
        }),
      }),
      { params: Promise.resolve({ batchId: 'BATCH-0003' }) },
    ),
    updateActionItem(
      new NextRequest('http://localhost/api/action-items/BATCH-0003', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assignee: '경쟁 수정 담당자',
          content: '경쟁 수정 조치',
          status: 'in_progress',
          expectedVersion: created.version,
        }),
      }),
      { params: Promise.resolve({ batchId: 'BATCH-0003' }) },
    ),
  ]);
  const updated = await concurrentUpdateResponses
    .find(({ status }) => status === 200)!
    .clone()
    .json();
  const updateConflict = await concurrentUpdateResponses
    .find(({ status }) => status === 409)!
    .json();

  expect(concurrentUpdateResponses.map(({ status }) => status).sort()).toEqual([
    200, 409,
  ]);
  expect(updated.version).toBe(created.version + 1);
  expect(updateConflict).toStrictEqual({
    code: 'ACTION_ITEM_CONFLICT',
    message: '다른 사용자가 먼저 시정조치를 저장했습니다. 최신 기록을 확인하세요.',
    latestActionItem: updated,
  });

  const storePath = getActionItemsStorePathForTest();
  const committedDisk = await readFile(storePath, 'utf8');
  await rm(storePath);
  await mkdir(storePath);

  let failedCreateResponse: Response | undefined;
  let failedUpdateResponse: Response | undefined;
  try {
    failedCreateResponse = await createActionItem(
      new NextRequest('http://localhost/api/action-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchId: 'BATCH-0007',
          assignee: '실패 담당자',
          content: '실패 조치',
          threshold: 4.5,
        }),
      }),
    );
    failedUpdateResponse = await updateActionItem(
      new NextRequest('http://localhost/api/action-items/BATCH-0003', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assignee: '실패 수정 담당자',
          content: '실패 수정 조치',
          status: 'in_progress',
          expectedVersion: updated.version,
        }),
      }),
      { params: Promise.resolve({ batchId: 'BATCH-0003' }) },
    );
  } finally {
    await rm(storePath, { recursive: true });
    await writeFile(storePath, committedDisk);
  }

  expect(failedCreateResponse?.status).toBe(502);
  expect(failedUpdateResponse?.status).toBe(502);
  expect(await readActionItem('BATCH-0007')).toBeNull();
  expect(await readActionItem('BATCH-0003')).toEqual(updated);
  expect(await readFile(storePath, 'utf8')).toBe(committedDisk);

  const listResponse = await getBatches(
    new NextRequest(
      'http://localhost/api/batches?page=1&threshold=4.5&riskOnly=false',
    ),
  );
  const list = await listResponse.json();

  expect(
    list.data.find(({ id }: { id: string }) => id === 'BATCH-0003'),
  ).toMatchObject({ actionItem: updated });
  expect(
    list.data.find(({ id }: { id: string }) => id === 'BATCH-0007'),
  ).toMatchObject({ actionItem: null });
  expect((await readdir(dirname(storePath))).sort()).toEqual([
    'action-items.json',
  ]);
});

test('should reject skipped and reversed PATCH status transitions without changing stored action items', async () => {
  const openCreateResponse = await createActionItem(
    new NextRequest('http://localhost/api/action-items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        batchId: 'BATCH-0003',
        assignee: '열림 담당자',
        content: '열림 조치',
        threshold: 4.5,
      }),
    }),
  );
  const progressCreateResponse = await createActionItem(
    new NextRequest('http://localhost/api/action-items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        batchId: 'BATCH-0007',
        assignee: '진행 담당자',
        content: '진행 조치',
        threshold: 4.5,
      }),
    }),
  );
  const progressCreated = await progressCreateResponse.json();
  const progressAdvanceResponse = await updateActionItem(
    new NextRequest('http://localhost/api/action-items/BATCH-0007', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assignee: '진행 담당자',
        content: '진행 조치',
        status: 'in_progress',
        expectedVersion: progressCreated.version,
      }),
    }),
    { params: Promise.resolve({ batchId: 'BATCH-0007' }) },
  );
  const doneCreateResponse = await createActionItem(
    new NextRequest('http://localhost/api/action-items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        batchId: 'BATCH-0019',
        assignee: '완료 담당자',
        content: '완료 조치',
        threshold: 4.5,
      }),
    }),
  );
  const doneCreated = await doneCreateResponse.json();
  const doneProgressResponse = await updateActionItem(
    new NextRequest('http://localhost/api/action-items/BATCH-0019', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assignee: '완료 담당자',
        content: '완료 조치',
        status: 'in_progress',
        expectedVersion: doneCreated.version,
      }),
    }),
    { params: Promise.resolve({ batchId: 'BATCH-0019' }) },
  );
  const doneProgressed = await doneProgressResponse.json();
  const doneAdvanceResponse = await updateActionItem(
    new NextRequest('http://localhost/api/action-items/BATCH-0019', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assignee: '완료 담당자',
        content: '완료 조치',
        status: 'done',
        expectedVersion: doneProgressed.version,
      }),
    }),
    { params: Promise.resolve({ batchId: 'BATCH-0019' }) },
  );
  const before = {
    open: await readActionItem('BATCH-0003'),
    progress: await readActionItem('BATCH-0007'),
    done: await readActionItem('BATCH-0019'),
  };

  const responses = await Promise.all([
    updateActionItem(
      new NextRequest('http://localhost/api/action-items/BATCH-0003', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assignee: '바뀐 열림 담당자',
          content: '바뀐 열림 조치',
          status: 'done',
          expectedVersion: before.open?.version,
        }),
      }),
      { params: Promise.resolve({ batchId: 'BATCH-0003' }) },
    ),
    updateActionItem(
      new NextRequest('http://localhost/api/action-items/BATCH-0007', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assignee: '바뀐 진행 담당자',
          content: '바뀐 진행 조치',
          status: 'open',
          expectedVersion: before.progress?.version,
        }),
      }),
      { params: Promise.resolve({ batchId: 'BATCH-0007' }) },
    ),
    updateActionItem(
      new NextRequest('http://localhost/api/action-items/BATCH-0019', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assignee: '바뀐 완료 담당자',
          content: '바뀐 완료 조치',
          status: 'in_progress',
          expectedVersion: before.done?.version,
        }),
      }),
      { params: Promise.resolve({ batchId: 'BATCH-0019' }) },
    ),
  ]);

  expect(openCreateResponse.status).toBe(201);
  expect(progressCreateResponse.status).toBe(201);
  expect(progressAdvanceResponse.status).toBe(200);
  expect(doneCreateResponse.status).toBe(201);
  expect(doneProgressResponse.status).toBe(200);
  expect(doneAdvanceResponse.status).toBe(200);
  expect(responses.map(({ status }) => status)).toEqual([422, 422, 422]);
  await Promise.all(
    responses.map(async (response) => {
      expect(await response.json()).toStrictEqual({
        code: 'ACTION_ITEM_INVALID_TRANSITION',
        message:
          '상태는 열림 → 진행 → 완료 순서로만 바꿀 수 있습니다.',
      });
    }),
  );
  expect(await readActionItem('BATCH-0003')).toEqual(before.open);
  expect(await readActionItem('BATCH-0007')).toEqual(before.progress);
  expect(await readActionItem('BATCH-0019')).toEqual(before.done);
});

test('should reject creating a new action for a non-risk batch or nonexistent batch id at the API boundary', async () => {
  const batchIds = ['BATCH-0001', 'BATCH-9999'];

  const responses = await Promise.all(
    batchIds.map((batchId) =>
      createActionItem(
        new NextRequest('http://localhost/api/action-items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            batchId,
            assignee: '김 품질',
            content: '공정 조건을 재확인합니다.',
            threshold: 4.5,
          }),
        }),
      ),
    ),
  );

  expect(responses.map(({ status }) => status)).toEqual([422, 422]);
  await Promise.all(
    responses.map(async (response) => {
      expect(await response.json()).toEqual({
        code: 'ACTION_ITEM_INELIGIBLE',
        message: '이 배치에는 새 시정조치를 등록할 수 없습니다.',
      });
    }),
  );
  await Promise.all(
    batchIds.map(async (batchId) => {
      expect(await readActionItem(batchId)).toBeNull();
    }),
  );
});

test('should persist created and updated action items atomically to the isolated JSON store and restore the latest record after a stand-in restart', async () => {
  const storePath = getActionItemsStorePathForTest();

  const createResponse = await createActionItem(
    new NextRequest('http://localhost/api/action-items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        batchId: 'BATCH-0003',
        assignee: '김민수',
        content: '원료 입고 검사 강화',
        threshold: 4.5,
      }),
    }),
  );
  const created = await createResponse.json();

  const updateResponse = await updateActionItem(
    new NextRequest('http://localhost/api/action-items/BATCH-0003', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assignee: '박지현',
        content: '공정 조건 재측정과 출하 보류',
        status: 'in_progress',
        expectedVersion: created.version,
      }),
    }),
    { params: Promise.resolve({ batchId: 'BATCH-0003' }) },
  );
  const updated = await updateResponse.json();
  const persisted = JSON.parse(await readFile(storePath, 'utf8'));

  expect(createResponse.status).toBe(201);
  expect(updateResponse.status).toBe(200);
  expect(persisted).toEqual([updated]);
  expect((await readdir(dirname(storePath))).sort()).toEqual([
    'action-items.json',
  ]);

  const restartedStore = createActionItemsStore(storePath);

  expect(await restartedStore.readActionItem('BATCH-0003')).toEqual(
    updated,
  );

  reloadActionItemsStoreForTest();
  const listResponse = await getBatches(
    new NextRequest(
      'http://localhost/api/batches?page=1&threshold=4.5&riskOnly=false',
    ),
  );
  const list = await listResponse.json();

  expect(list.data.find(({ id }: { id: string }) => id === 'BATCH-0003'))
    .toMatchObject({
      actionItem: updated,
    });
});

test('should reload the latest created and updated action item from an independent fresh JSON store instance after stand-in restart', async () => {
  const createFirstResponse = await createActionItem(
    new NextRequest('http://localhost/api/action-items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        batchId: 'BATCH-0007',
        assignee: '이수진',
        content: '입고 검사 결과 재확인',
        threshold: 4.5,
      }),
    }),
  );
  const createdFirst = await createFirstResponse.json();

  const createLatestResponse = await createActionItem(
    new NextRequest('http://localhost/api/action-items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        batchId: 'BATCH-0003',
        assignee: '김민수',
        content: '원료 입고 검사 강화',
        threshold: 4.5,
      }),
    }),
  );
  const createdLatest = await createLatestResponse.json();
  const updateLatestResponse = await updateActionItem(
    new NextRequest('http://localhost/api/action-items/BATCH-0003', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assignee: '박지현',
        content: '공정 조건 재측정과 출하 보류',
        status: 'in_progress',
        expectedVersion: createdLatest.version,
      }),
    }),
    { params: Promise.resolve({ batchId: 'BATCH-0003' }) },
  );
  const updatedLatest = await updateLatestResponse.json();

  const independentlyCreatedStore = createActionItemsStore(
    getActionItemsStorePathForTest(),
  );

  expect(createFirstResponse.status).toBe(201);
  expect(createLatestResponse.status).toBe(201);
  expect(updateLatestResponse.status).toBe(200);
  expect(
    await independentlyCreatedStore.readActionItem('BATCH-0007'),
  ).toEqual(createdFirst);
  expect(
    await independentlyCreatedStore.readActionItem('BATCH-0003'),
  ).toEqual(updatedLatest);

  reloadActionItemsStoreForTest();
  const listResponse = await getBatches(
    new NextRequest(
      'http://localhost/api/batches?page=1&threshold=4.5&riskOnly=false',
    ),
  );
  const list = await listResponse.json();

  expect(
    list.data.find(({ id }: { id: string }) => id === 'BATCH-0007'),
  ).toMatchObject({ actionItem: createdFirst });
  expect(
    list.data.find(({ id }: { id: string }) => id === 'BATCH-0003'),
  ).toMatchObject({ actionItem: updatedLatest });
});

test('should validate action-item API contracts with no-store headers, hide stand-in details on failure, and deny disallowed action-item stand-in requests with 403', async () => {
  const expectedCreated = {
    batchId: 'BATCH-0003',
    assignee: '김 품질',
    content: '공정 조건을 재확인합니다.',
    status: 'open',
    version: 1,
    updatedAt: '2026-12-11T08:00:00.000Z',
  };
  const expectedUpdated = {
    ...expectedCreated,
    assignee: '박 품질',
    content: '공정 조건을 재측정했습니다.',
    status: 'in_progress',
    version: 2,
    updatedAt: '2026-12-11T08:01:00.000Z',
  };
  let forwardedCreateHeaders: Headers | undefined;
  let forwardedUpdateHeaders: Headers | undefined;
  const forwardedUpdateIds: string[] = [];

  server.use(
    http.post(
      `${env.STANDIN_API_URL}/api/action-items`,
      ({ request }) => {
        forwardedCreateHeaders = new Headers(request.headers);

        return HttpResponse.json({
          ...expectedCreated,
          internal: 'stand-in-only create detail',
        });
      },
    ),
    http.patch(
      `${env.STANDIN_API_URL}/api/action-items/:batchId`,
      ({ params, request }) => {
        forwardedUpdateHeaders = new Headers(request.headers);
        forwardedUpdateIds.push(String(params.batchId));

        return HttpResponse.json({
          ...expectedUpdated,
          internal: 'stand-in-only update detail',
        });
      },
    ),
  );

  const createResponse = await createActionItem(
    new NextRequest('http://localhost/api/action-items', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer private-value',
        Cookie: 'codespace=private-cookie',
        'Content-Type': 'application/json; charset=utf-8',
        'X-Incoming-Only': 'private-header',
      },
      body: JSON.stringify({
        batchId: expectedCreated.batchId,
        assignee: expectedCreated.assignee,
        content: expectedCreated.content,
        threshold: 4.5,
      }),
    }),
  );
  const updateResponse = await updateActionItem(
    new NextRequest(
      'http://localhost/api/action-items/BATCH-0003',
      {
        method: 'PATCH',
        headers: {
          Authorization: 'Bearer private-value',
          Cookie: 'codespace=private-cookie',
          'Content-Type': 'application/json',
          'X-Incoming-Only': 'private-header',
        },
        body: JSON.stringify({
          assignee: expectedUpdated.assignee,
          content: expectedUpdated.content,
          status: expectedUpdated.status,
          expectedVersion: expectedCreated.version,
        }),
      },
    ),
    { params: Promise.resolve({ batchId: 'BATCH-0003' }) },
  );

  expect(createResponse.status).toBe(201);
  expect(updateResponse.status).toBe(200);
  expect(await createResponse.json()).toStrictEqual(expectedCreated);
  expect(await updateResponse.json()).toStrictEqual(expectedUpdated);
  expect(createResponse.headers.get('Cache-Control')).toBe('no-store');
  expect(updateResponse.headers.get('Cache-Control')).toBe('no-store');
  expect(forwardedCreateHeaders?.get('authorization')).toBeNull();
  expect(forwardedCreateHeaders?.get('cookie')).toBeNull();
  expect(forwardedCreateHeaders?.get('x-incoming-only')).toBeNull();
  expect(forwardedUpdateHeaders?.get('authorization')).toBeNull();
  expect(forwardedUpdateHeaders?.get('cookie')).toBeNull();
  expect(forwardedUpdateHeaders?.get('x-incoming-only')).toBeNull();

  const malformedCreateResponses = await Promise.all([
    createActionItem(
      new NextRequest('http://localhost/api/action-items', {
        method: 'POST',
        body: JSON.stringify({
          batchId: 'BATCH-0003',
          assignee: '김 품질',
          content: '조치',
          threshold: 4.5,
        }),
      }),
    ),
    createActionItem(
      new NextRequest('http://localhost/api/action-items', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          batchId: 'BATCH-0003',
          assignee: '김 품질',
          content: '조치',
          threshold: 4.5,
        }),
      }),
    ),
    createActionItem(
      new NextRequest('http://localhost/api/action-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchId: 'BATCH-0003',
          assignee: '김 품질',
          content: '조치',
          threshold: 4.5,
          unexpected: true,
        }),
      }),
    ),
  ]);
  const malformedUpdateResponses = await Promise.all([
    updateActionItem(
      new NextRequest('http://localhost/api/action-items/BATCH-0003', {
        method: 'PATCH',
        body: JSON.stringify({
          assignee: '김 품질',
          content: '조치',
          status: 'in_progress',
          expectedVersion: 1,
        }),
      }),
      { params: Promise.resolve({ batchId: 'BATCH-0003' }) },
    ),
    updateActionItem(
      new NextRequest('http://localhost/api/action-items/BATCH-0003', {
        method: 'PATCH',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify({
          assignee: '김 품질',
          content: '조치',
          status: 'in_progress',
          expectedVersion: 1,
        }),
      }),
      { params: Promise.resolve({ batchId: 'BATCH-0003' }) },
    ),
    updateActionItem(
      new NextRequest('http://localhost/api/action-items/BATCH-0003', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assignee: '김 품질',
          content: '조치',
          status: 'in_progress',
          expectedVersion: 1,
          unexpected: true,
        }),
      }),
      { params: Promise.resolve({ batchId: 'BATCH-0003' }) },
    ),
  ]);
  const invalidPathIds = ['BATCH-003', 'BATCH-00003', 'BATCH-ABCD'];
  const invalidPathResponses = await Promise.all(
    invalidPathIds.map((batchId) =>
      updateActionItem(
        new NextRequest(
          `http://localhost/api/action-items/${batchId}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              assignee: '김 품질',
              content: '조치',
              status: 'in_progress',
              expectedVersion: 1,
            }),
          },
        ),
        { params: Promise.resolve({ batchId }) },
      ),
    ),
  );

  expect(
    [
      ...malformedCreateResponses,
      ...malformedUpdateResponses,
      ...invalidPathResponses,
    ].map(({ status }) => status),
  ).toEqual([400, 400, 400, 400, 400, 400, 400, 400, 400]);
  expect(
    [
      ...malformedCreateResponses,
      ...malformedUpdateResponses,
      ...invalidPathResponses,
    ].every(
      (response) =>
        response.headers.get('Cache-Control') === 'no-store',
    ),
  ).toBe(true);
  expect(forwardedUpdateIds).toEqual(['BATCH-0003']);

  server.use(
    http.post(`${env.STANDIN_API_URL}/api/action-items`, () =>
      HttpResponse.json({ ...expectedCreated, batchId: 'BATCH-0007' }),
    ),
    http.patch(
      `${env.STANDIN_API_URL}/api/action-items/:batchId`,
      () =>
        HttpResponse.json({
          ...expectedUpdated,
          batchId: 'BATCH-ABCD',
        }),
    ),
  );

  const mismatchedSuccessResponses = await Promise.all([
    createActionItem(
      new NextRequest('http://localhost/api/action-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchId: 'BATCH-0003',
          assignee: expectedCreated.assignee,
          content: expectedCreated.content,
          threshold: 4.5,
        }),
      }),
    ),
    updateActionItem(
      new NextRequest('http://localhost/api/action-items/BATCH-0003', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assignee: expectedUpdated.assignee,
          content: expectedUpdated.content,
          status: expectedUpdated.status,
          expectedVersion: expectedCreated.version,
        }),
      }),
      { params: Promise.resolve({ batchId: 'BATCH-0003' }) },
    ),
  ]);

  expect(mismatchedSuccessResponses.map(({ status }) => status)).toEqual([
    502, 502,
  ]);

  server.use(
    http.post(`${env.STANDIN_API_URL}/api/action-items`, () =>
      HttpResponse.json(
        {
          code: 'ACTION_ITEM_CONFLICT',
          message: 'malicious stand-in conflict detail',
          latestActionItem: {
            ...expectedCreated,
            batchId: 'BATCH-0007',
          },
        },
        { status: 409 },
      ),
    ),
    http.patch(
      `${env.STANDIN_API_URL}/api/action-items/:batchId`,
      () =>
        HttpResponse.json(
          {
            code: 'ACTION_ITEM_CONFLICT',
            message: 'malicious stand-in conflict detail',
            latestActionItem: {
              ...expectedUpdated,
              batchId: 'BATCH-ABCD',
            },
          },
          { status: 409 },
        ),
    ),
  );

  const invalidConflictBodies = await Promise.all(
    [
      await createActionItem(
        new NextRequest('http://localhost/api/action-items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            batchId: 'BATCH-0003',
            assignee: expectedCreated.assignee,
            content: expectedCreated.content,
            threshold: 4.5,
          }),
        }),
      ),
      await updateActionItem(
        new NextRequest('http://localhost/api/action-items/BATCH-0003', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            assignee: expectedUpdated.assignee,
            content: expectedUpdated.content,
            status: expectedUpdated.status,
            expectedVersion: expectedCreated.version,
          }),
        }),
        { params: Promise.resolve({ batchId: 'BATCH-0003' }) },
      ),
    ].map(async (response) => ({
      status: response.status,
      body: await response.text(),
    })),
  );

  expect(invalidConflictBodies.map(({ status }) => status)).toEqual([
    502, 502,
  ]);
  for (const { body } of invalidConflictBodies) {
    expect(body).not.toContain('malicious');
    expect(body).not.toContain('private');
  }

  server.use(
    http.post(`${env.STANDIN_API_URL}/api/action-items`, () =>
      HttpResponse.json(
        {
          code: 'ACTION_ITEM_CONFLICT',
          message: 'malicious stand-in conflict detail',
          latestActionItem: {
            ...expectedCreated,
            detail: 'private conflict detail',
          },
        },
        { status: 409 },
      ),
    ),
    http.patch(
      `${env.STANDIN_API_URL}/api/action-items/:batchId`,
      () =>
        HttpResponse.json(
          {
            code: 'ACTION_ITEM_CONFLICT',
            message: 'malicious stand-in conflict detail',
            latestActionItem: {
              ...expectedUpdated,
              detail: 'private conflict detail',
            },
          },
          { status: 409 },
        ),
    ),
  );

  const sanitizedConflicts = await Promise.all([
    createActionItem(
      new NextRequest('http://localhost/api/action-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchId: expectedCreated.batchId,
          assignee: expectedCreated.assignee,
          content: expectedCreated.content,
          threshold: 4.5,
        }),
      }),
    ),
    updateActionItem(
      new NextRequest('http://localhost/api/action-items/BATCH-0003', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assignee: expectedUpdated.assignee,
          content: expectedUpdated.content,
          status: expectedUpdated.status,
          expectedVersion: expectedCreated.version,
        }),
      }),
      { params: Promise.resolve({ batchId: 'BATCH-0003' }) },
    ),
  ]);
  const sanitizedConflictBodies = await Promise.all(
    sanitizedConflicts.map((response) => response.text()),
  );

  expect(sanitizedConflicts.map(({ status }) => status)).toEqual([
    409, 409,
  ]);
  for (const body of sanitizedConflictBodies) {
    expect(body).not.toContain('malicious');
    expect(body).not.toContain('private');
    expect(body).not.toContain('detail');
  }

  server.use(
    http.patch(
      `${env.STANDIN_API_URL}/api/action-items/:batchId`,
      () =>
        HttpResponse.json(
          {
            code: 'ACTION_ITEM_INVALID_TRANSITION',
            message: 'malicious transition detail',
            detail: 'private transition draft',
          },
          { status: 422 },
        ),
    ),
  );

  const maliciousTransitionResponse = await updateActionItem(
    new NextRequest('http://localhost/api/action-items/BATCH-0003', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assignee: expectedUpdated.assignee,
        content: expectedUpdated.content,
        status: expectedUpdated.status,
        expectedVersion: expectedCreated.version,
      }),
    }),
    { params: Promise.resolve({ batchId: 'BATCH-0003' }) },
  );
  const maliciousTransitionBody = await maliciousTransitionResponse.text();

  expect(maliciousTransitionResponse.status).toBe(502);
  expect(maliciousTransitionBody).not.toContain('malicious');
  expect(maliciousTransitionBody).not.toContain('private');

  server.use(
    http.post(`${env.STANDIN_API_URL}/api/action-items`, () =>
      HttpResponse.json(
        {
          message: 'internal stand-in failed',
          detail: `${env.STANDIN_API_URL} action store failed`,
        },
        { status: 503 },
      ),
    ),
    http.patch(
      `${env.STANDIN_API_URL}/api/action-items/:batchId`,
      () =>
        HttpResponse.json(
          {
            message: 'internal stand-in failed',
            detail: `${env.STANDIN_API_URL} action store failed`,
          },
          { status: 503 },
        ),
    ),
  );

  const createFailure = await createActionItem(
    new NextRequest('http://localhost/api/action-items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        batchId: 'BATCH-0007',
        assignee: '김 품질',
        content: '조치',
        threshold: 4.5,
      }),
    }),
  );
  const updateFailure = await updateActionItem(
    new NextRequest('http://localhost/api/action-items/BATCH-0003', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assignee: '김 품질',
        content: '조치',
        status: 'in_progress',
        expectedVersion: 1,
      }),
    }),
    { params: Promise.resolve({ batchId: 'BATCH-0003' }) },
  );
  const failureBodies = await Promise.all([
    createFailure.text(),
    updateFailure.text(),
  ]);

  expect([createFailure.status, updateFailure.status]).toEqual([
    502, 502,
  ]);
  expect([createFailure, updateFailure].every(
    (response) => response.headers.get('Cache-Control') === 'no-store',
  )).toBe(true);
  expect(failureBodies).toEqual([
    JSON.stringify({ message: '시정조치를 등록하지 못했습니다.' }),
    JSON.stringify({ message: '시정조치를 수정하지 못했습니다.' }),
  ]);
  for (const body of failureBodies) {
    expect(body).not.toContain('127.0.0.1');
    expect(body).not.toContain('3101');
    expect(body).not.toContain('STANDIN_API_URL');
    expect(body).not.toContain('internal');
  }

  expect(Object.keys(actionItemRoute).sort()).toEqual(['POST']);
  expect(Object.keys(actionItemByBatchRoute).sort()).toEqual(['PATCH']);
  const disallowedResponses = await Promise.all([
    fetch(`${env.STANDIN_API_URL}/api/action-items`, {
      redirect: 'error',
    }),
    fetch(`${env.STANDIN_API_URL}/api/action-items/BATCH-0003`, {
      method: 'DELETE',
      redirect: 'error',
    }),
    fetch(`${env.STANDIN_API_URL}/api/action-items/BATCH-0003`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
      redirect: 'error',
    }),
  ]);

  expect(disallowedResponses.map(({ status }) => status)).toEqual([
    403, 403, 403,
  ]);
});
