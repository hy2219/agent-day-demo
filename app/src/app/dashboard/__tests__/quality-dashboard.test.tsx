import { expect, test } from 'vitest';

import { renderApp, screen, within } from '@/testing/test-utils';

import { QualityDashboard } from '../_components/quality-dashboard';

test('should render four summary cards and the first twenty batches on initial load', async () => {
  renderApp(<QualityDashboard />);

  const summary = await screen.findByRole('region', { name: '품질 요약' });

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

  const batchList = screen.getByRole('region', { name: '배치 품질 목록' });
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
