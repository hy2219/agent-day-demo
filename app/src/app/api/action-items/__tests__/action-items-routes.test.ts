import { readFile, readdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { NextRequest } from 'next/server';
import { expect, test } from 'vitest';

import {
  createActionItemsStore,
  getActionItemsStorePathForTest,
  readActionItem,
  reloadActionItemsStoreForTest,
} from '@/testing/mocks/action-items-store';

import { GET as getBatches } from '../../batches/route';
import { PATCH as updateActionItem } from '../[batchId]/route';
import { POST as createActionItem } from '../route';

test('should reject creating a new action for a non-risk batch or nonexistent batch id at the API boundary', async () => {
  const batchIds = ['BATCH-0001', 'BATCH-9999'];

  const responses = await Promise.all(
    batchIds.map((batchId) =>
      createActionItem(
        new NextRequest('http://localhost/api/action-items', {
          method: 'POST',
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
