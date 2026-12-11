import { mkdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { expect, test } from '@playwright/test';

test('CAPA-01: 위험 배치에서 시정조치를 등록·수정하고 재조회 후 상태를 확인한다', async ({
  page,
  request,
}) => {
  const modulePath = fileURLToPath(import.meta.url);
  const repoRoot = resolve(dirname(modulePath), '../../..');
  const scratchPath = resolve(repoRoot, '.scratch');
  const runTmp = resolve(tmpdir());
  const ownershipError = 'stop demo mock and rerun via just accept';

  try {
    const mockOwner = (
      await readFile(resolve(scratchPath, 'mock-server.owner'), 'utf8')
    ).trim();

    if (
      mockOwner !== runTmp ||
      dirname(runTmp) !== scratchPath ||
      !basename(runTmp).startsWith('browser-acceptance.')
    ) {
      throw new Error(ownershipError);
    }
  } catch {
    throw new Error(ownershipError);
  }

  const browserRequestUrls: string[] = [];
  const failedAssets: string[] = [];
  const screenshotPath = resolve(
    '..',
    '.scratch',
    'playwright-evidence',
    'capa-01-dashboard.png',
  );

  await mkdir(dirname(screenshotPath), { recursive: true });
  page.on('request', (browserRequest) => {
    browserRequestUrls.push(browserRequest.url());
  });
  page.on('response', (response) => {
    if (response.url().includes('/_next/') && response.status() >= 400) {
      failedAssets.push(response.url());
    }
  });

  await page.goto('/dashboard');
  await page.waitForLoadState('networkidle');

  const batchList = page.getByRole('region', { name: '배치 품질 목록' });
  const riskRow = batchList.getByRole('row', {
    name: 'BATCH-0003 시정조치 등록',
  });
  const neutralRow = batchList.getByRole('row').filter({
    hasText: 'BATCH-0001',
  });

  await expect(
    batchList.getByText('클릭하여 시정조치 등록'),
  ).toBeVisible();
  await expect(riskRow).toHaveAttribute('tabindex', '0');
  await expect(riskRow.getByRole('button')).toHaveCount(0);
  await expect(neutralRow).not.toHaveAttribute('tabindex');
  await expect(neutralRow.getByRole('button')).toHaveCount(0);
  await neutralRow.click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await riskRow.focus();
  await riskRow.press('Enter');

  let drawer = page.getByRole('dialog', { name: '시정조치 등록' });
  await expect(drawer).toBeVisible();
  await drawer.getByLabel('담당자').fill('샘플 담당자');
  await drawer.getByLabel('조치 내용').fill('시험용 공정 점검 조치');
  await drawer.getByRole('button', { name: '저장' }).click();
  await expect(drawer).toHaveCount(0);

  let savedRow = batchList.getByRole('row', {
    name: 'BATCH-0003 시정조치 수정',
  });
  await expect(savedRow.getByText('열림', { exact: true })).toBeVisible();
  await savedRow.press(' ');

  drawer = page.getByRole('dialog', { name: '시정조치 수정' });
  await expect(drawer.getByLabel('담당자')).toHaveValue('샘플 담당자');
  await expect(drawer.getByLabel('조치 내용')).toHaveValue(
    '시험용 공정 점검 조치',
  );
  await drawer.getByLabel('상태').selectOption('in_progress');
  await drawer.getByLabel('조치 내용').fill('시험용 공정 점검 조치 갱신');
  await drawer.getByRole('button', { name: '저장' }).click();
  await expect(drawer).toHaveCount(0);
  await expect(savedRow.getByText('진행', { exact: true })).toBeVisible();

  await page.reload();
  await page.waitForLoadState('networkidle');

  savedRow = batchList.getByRole('row', {
    name: 'BATCH-0003 시정조치 수정',
  });
  await expect(savedRow.getByText('진행', { exact: true })).toBeVisible();
  await page.locator('body').screenshot({ path: screenshotPath });
  await savedRow.click();

  drawer = page.getByRole('dialog', { name: '시정조치 수정' });
  await expect(drawer.getByLabel('담당자')).toHaveValue('샘플 담당자');
  await expect(drawer.getByLabel('조치 내용')).toHaveValue(
    '시험용 공정 점검 조치 갱신',
  );
  await expect(drawer.getByLabel('상태')).toHaveValue('in_progress');
  await drawer.getByRole('button', { name: '닫기' }).click();

  const forbiddenStandInResponses = await Promise.all([
    request.get('http://127.0.0.1:3101/api/action-items'),
    request.delete('http://127.0.0.1:3101/api/action-items/BATCH-0003'),
    request.put('http://127.0.0.1:3101/api/action-items/BATCH-0003'),
  ]);
  for (const response of forbiddenStandInResponses) {
    expect(response.status()).toBe(403);
  }

  const sameAppResponse = await request.get('/api/action-items');
  expect(sameAppResponse.status()).toBe(405);
  await expect(page.locator('body')).not.toContainText('127.0.0.1:3101');
  await expect(page.locator('body')).not.toContainText('STANDIN_API_URL');
  expect(
    browserRequestUrls.some(
      (url) => url.includes('127.0.0.1:3101') || url.includes('STANDIN_API_URL'),
    ),
  ).toBe(false);
  expect(failedAssets).toEqual([]);
});
