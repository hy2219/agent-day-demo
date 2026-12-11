import { expect, test } from 'vitest';

import { fireEvent, renderApp, screen, within } from '@/testing/test-utils';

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
