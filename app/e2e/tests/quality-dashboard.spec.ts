import { mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

import { expect, test } from '@playwright/test';

test('QUALITY-01: 비공개 대시보드에서 요약·목록·위험 필터·경고 기준을 확인한다', async ({
  page,
  request,
}) => {
  const failedAssets: string[] = [];
  const browserRequestUrls: string[] = [];
  const screenshotPath = resolve(
    '..',
    '.scratch',
    'playwright-evidence',
    'quality-01-dashboard.png',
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

  const summary = page.getByRole('region', { name: '품질 요약' });
  const riskCard = summary
    .getByRole('heading', { name: '위험 배치 수' })
    .locator('../..');
  const summaryCards = [
    [
      summary.getByRole('heading', { name: '전체 배치 수' }).locator('../..'),
      '3,240',
    ],
    [
      summary.getByRole('heading', { name: '평균 불량률' }).locator('../..'),
      '2.75%',
    ],
    [riskCard, '376'],
    [
      summary
        .getByRole('heading', { name: '평균 다운타임 비율' })
        .locator('../..'),
      '2.50%',
    ],
  ] as const;
  const cardTitles = summary.getByRole('heading');
  await expect(cardTitles).toHaveCount(4);
  for (const [card, value] of summaryCards) {
    await expect(card).toContainText(value);
  }
  const titleBoxes = await cardTitles.evaluateAll((titles) =>
    titles.map((title) => title.getBoundingClientRect().top),
  );
  expect(new Set(titleBoxes).size).toBe(1);

  const batchList = page.getByRole('region', { name: '배치 품질 목록' });
  const batchRows = batchList.getByRole('row').filter({
    has: page.locator('td'),
  });
  await expect(batchRows).toHaveCount(20);
  await expect(batchRows.first()).toContainText('BATCH-0001');
  await expect(batchRows.last()).toContainText('BATCH-0020');
  await expect(batchRows.filter({ hasText: 'BATCH-0001' })).not.toContainText(
    '위험',
  );
  await expect(batchRows.filter({ hasText: 'BATCH-0003' })).toContainText(
    '위험',
  );
  await page.locator('body').screenshot({
    path: screenshotPath,
  });
  await batchList.getByRole('link', { name: '다음 쪽' }).click();
  await expect(batchRows.first()).toContainText('BATCH-0021');
  await expect(batchRows.last()).toContainText('BATCH-0040');

  const riskOnly = page.getByRole('switch', { name: '위험 배치만' });
  await riskOnly.check();
  await expect(batchRows).toHaveCount(20);
  await expect(batchRows.first()).toContainText('BATCH-0003');
  await expect(batchRows.first().getByText('위험')).toBeVisible();
  await expect(batchRows.first()).toHaveClass(/bg-destructive\/10/);
  await batchList.getByRole('link', { name: '다음 쪽' }).click();
  const nearEdgeRow = batchRows.filter({ hasText: 'BATCH-0291' });
  await expect(nearEdgeRow).toContainText('4.504%');
  await expect(nearEdgeRow.getByText('위험')).toBeVisible();

  const thresholdInput = page.getByRole('textbox', { name: '경고 기준' });
  await thresholdInput.fill('100');
  await page.getByRole('button', { name: '경고 기준 저장' }).click();
  await expect(riskCard.getByText('0', { exact: true })).toBeVisible();
  await expect(
    page.getByText('현재 기준에 해당하는 위험 배치가 없습니다.'),
  ).toBeVisible();

  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('textbox', { name: '경고 기준' })).toHaveValue(
    '100',
  );
  await page.getByRole('switch', { name: '위험 배치만' }).check();
  await expect(
    page.getByText('현재 기준에 해당하는 위험 배치가 없습니다.'),
  ).toBeVisible();
  await page.getByRole('switch', { name: '위험 배치만' }).uncheck();
  await expect(
    page.getByRole('row').filter({ has: page.locator('td') }),
  ).toHaveCount(20);
  await page.getByRole('switch', { name: '위험 배치만' }).check();

  const disallowedPath = await request.get(
    'http://127.0.0.1:3101/api/not-allowed',
  );
  const disallowedMethod = await request.post(
    'http://127.0.0.1:3101/api/batches',
  );
  expect(disallowedPath.status()).toBe(403);
  expect(disallowedMethod.status()).toBe(403);

  await expect(page.locator('body')).not.toContainText('127.0.0.1:3101');
  await expect(page.locator('body')).not.toContainText('STANDIN_API_URL');
  expect(
    browserRequestUrls.some(
      (url) => url.includes('127.0.0.1:3101') || url.includes('STANDIN_API_URL'),
    ),
  ).toBe(false);
  expect(failedAssets).toEqual([]);
});
