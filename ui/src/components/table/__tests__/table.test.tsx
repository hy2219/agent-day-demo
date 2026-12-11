import { fireEvent, render, screen, within } from '@testing-library/react';
import { vi } from 'vitest';

import { Table } from '../table';

type Entry = {
  id: string;
  value: string;
};

const columns = [{ title: 'Value', field: 'value' as const }];

test('should render the default empty message when omitted and a custom empty message when provided', () => {
  const { rerender } = render(<Table data={[]} columns={columns} />);

  expect(screen.getByText('No Entries Found')).toBeInTheDocument();

  rerender(
    <Table
      data={[]}
      columns={columns}
      emptyMessage="현재 기준에 해당하는 위험 배치가 없습니다."
    />,
  );

  expect(
    screen.getByText('현재 기준에 해당하는 위험 배치가 없습니다.'),
  ).toBeInTheDocument();
});

test('should apply optional row class names while keeping neutral catalog defaults', () => {
  const data = [
    { id: 'one', value: 'Standard' },
    { id: 'two', value: 'Selected' },
  ];

  const { rerender } = render(<Table data={data} columns={columns} />);

  const rows = screen.getAllByRole('row');

  expect(rows[1]).not.toHaveClass('bg-destructive/10');
  expect(rows[2]).not.toHaveClass('bg-destructive/10');

  rerender(
    <Table
      data={data}
      columns={columns}
      getRowClassName={(entry) =>
        entry.id === 'two' ? 'bg-destructive/10' : undefined
      }
    />,
  );

  expect(screen.getAllByRole('row')[1]).not.toHaveClass('bg-destructive/10');
  expect(screen.getByRole('row', { name: 'Selected' })).toHaveClass(
    'bg-destructive/10',
  );
});

test('should render middle-page URL pagination with previous, prior, and next links and invoke onPageChange callback when provided', () => {
  const data: Entry[] = [{ id: 'one', value: 'Standard' }];
  const onPageChange = vi.fn();

  const { rerender } = render(
    <Table
      data={data}
      columns={columns}
      pagination={{
        totalPages: 5,
        currentPage: 3,
        rootUrl: '/records',
      }}
    />,
  );

  const pagination = screen.getByRole('navigation', { name: 'pagination' });
  const previous = within(pagination).getByRole('link', {
    name: 'Previous',
  });
  const priorPage = within(pagination).getByRole('link', { name: '2' });
  const next = within(pagination).getByRole('link', {
    name: 'Next',
  });
  const currentPage = within(pagination).getByRole('link', { name: '3' });

  expect(previous).toHaveAttribute('href', '/records?page=2');
  expect(priorPage).toHaveAttribute('href', '/records?page=2');
  expect(currentPage).toHaveAttribute('href', '/records?page=3');
  expect(next).toHaveAttribute('href', '/records?page=4');

  onPageChange.mockClear();
  rerender(
    <Table
      data={data}
      columns={columns}
      pagination={{
        totalPages: 5,
        currentPage: 3,
        rootUrl: '/records',
        onPageChange,
      }}
    />,
  );

  fireEvent.click(screen.getByRole('link', { name: 'Previous' }));
  fireEvent.click(
    within(screen.getByRole('navigation', { name: 'pagination' })).getByRole(
      'link',
      { name: '2' },
    ),
  );
  fireEvent.click(screen.getByRole('link', { name: '4' }));
  fireEvent.click(screen.getByRole('link', { name: '3' }));

  expect(onPageChange.mock.calls).toEqual([[2], [2], [4]]);
});
