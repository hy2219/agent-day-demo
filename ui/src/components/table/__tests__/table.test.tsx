import { fireEvent, render, screen, within } from '@testing-library/react';
import { vi } from 'vitest';

import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableElement,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '../table';

type Entry = {
  id: string;
  value: string;
};

const columns = [{ title: 'Value', field: 'value' as const }];

test('should support opt-in interactive row click and keyboard activation while leaving non-interactive rows neutral', () => {
  const onRowClick = vi.fn();
  const data = [
    { id: 'interactive', value: 'Interactive' },
    { id: 'neutral', value: 'Neutral' },
  ];
  const columnsWithControl = [
    { title: 'Value', field: 'value' as const },
    {
      title: 'Control',
      field: 'value' as const,
      Cell: () => <button type="button">Nested control</button>,
    },
  ];

  render(
    <Table
      data={data}
      columns={columnsWithControl}
      onRowClick={onRowClick}
      isRowInteractive={(entry) => entry.id === 'interactive'}
      getRowAriaLabel={(entry) => `Open ${entry.value}`}
    />,
  );

  const interactiveRow = screen.getByRole('row', {
    name: 'Open Interactive',
  });
  const neutralRow = screen.getByRole('row', { name: /Neutral/ });

  expect(interactiveRow).toHaveAttribute('tabindex', '0');
  expect(neutralRow).not.toHaveAttribute('tabindex');
  expect(neutralRow).not.toHaveAttribute('aria-label');

  fireEvent.click(interactiveRow);
  fireEvent.keyDown(interactiveRow, { key: 'Enter' });
  fireEvent.keyDown(interactiveRow, { key: ' ' });
  fireEvent.click(
    within(interactiveRow).getByRole('button', { name: 'Nested control' }),
  );
  fireEvent.click(neutralRow);
  fireEvent.keyDown(neutralRow, { key: 'Enter' });

  expect(onRowClick.mock.calls).toEqual([
    [data[0]],
    [data[0]],
    [data[0]],
  ]);
});

test('should focus interactive rows, prevent supported key defaults, and ignore other keys without callbacks', () => {
  const onRowClick = vi.fn();

  const { rerender } = render(
    <Table
      data={[{ id: 'interactive', value: 'Interactive' }]}
      columns={columns}
      isRowInteractive={() => true}
      onRowClick={onRowClick}
    />,
  );
  const row = screen.getByRole('row', { name: 'Interactive' });
  const unrelatedKey = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    key: 'Escape',
  });
  const activationKey = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    key: 'Enter',
  });

  fireEvent.click(row);

  expect(row).toHaveFocus();
  expect(row).not.toHaveAttribute('aria-label');
  expect(row.dispatchEvent(unrelatedKey)).toBe(true);
  expect(unrelatedKey.defaultPrevented).toBe(false);
  expect(row.dispatchEvent(activationKey)).toBe(false);
  expect(activationKey.defaultPrevented).toBe(true);
  expect(onRowClick).toHaveBeenCalledTimes(2);

  rerender(
    <Table
      data={[{ id: 'callback-free', value: 'Callback free' }]}
      columns={columns}
      isRowInteractive={() => true}
      getRowAriaLabel={() => 'Open callback-free row'}
    />,
  );
  const callbackFreeRow = screen.getByRole('row', {
    name: 'Open callback-free row',
  });

  fireEvent.click(callbackFreeRow);
  fireEvent.keyDown(callbackFreeRow, { key: ' ' });

  expect(callbackFreeRow).toHaveFocus();
});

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

test.each([
  {
    layout: 'first page',
    totalPages: 5,
    currentPage: 1,
    links: [
      ['1', '/records?page=1'],
      ['2', '/records?page=2'],
      ['Next', '/records?page=2'],
    ],
    ellipsisCount: 1,
  },
  {
    layout: 'second page',
    totalPages: 5,
    currentPage: 2,
    links: [
      ['Previous', '/records?page=1'],
      ['1', '/records?page=1'],
      ['2', '/records?page=2'],
      ['3', '/records?page=3'],
      ['Next', '/records?page=3'],
    ],
    ellipsisCount: 1,
  },
  {
    layout: 'middle page',
    totalPages: 9,
    currentPage: 5,
    links: [
      ['Previous', '/records?page=4'],
      ['4', '/records?page=4'],
      ['5', '/records?page=5'],
      ['6', '/records?page=6'],
      ['Next', '/records?page=6'],
    ],
    ellipsisCount: 2,
  },
  {
    layout: 'penultimate page',
    totalPages: 9,
    currentPage: 8,
    links: [
      ['Previous', '/records?page=7'],
      ['7', '/records?page=7'],
      ['8', '/records?page=8'],
      ['9', '/records?page=9'],
      ['Next', '/records?page=9'],
    ],
    ellipsisCount: 1,
  },
  {
    layout: 'last page',
    totalPages: 9,
    currentPage: 9,
    links: [
      ['Previous', '/records?page=8'],
      ['8', '/records?page=8'],
      ['9', '/records?page=9'],
    ],
    ellipsisCount: 1,
  },
  {
    layout: 'one-page result',
    totalPages: 1,
    currentPage: 1,
    links: [['1', '/records?page=1']],
    ellipsisCount: 0,
  },
])(
  'should render exact $layout pagination links',
  ({ totalPages, currentPage, links, ellipsisCount }) => {
    render(
      <Table
        data={[{ id: 'one', value: 'Standard' }]}
        columns={columns}
        pagination={{ totalPages, currentPage, rootUrl: '/records' }}
      />,
    );

    const pagination = screen.getByRole('navigation', { name: 'pagination' });
    const renderedLinks = within(pagination).getAllByRole('link');
    const currentLinks = pagination.querySelectorAll('[aria-current="page"]');
    const ellipses = pagination.querySelectorAll('span[aria-hidden="true"]');

    expect(
      renderedLinks.map((link) => [
        link.getAttribute('aria-label') ?? link.textContent,
        link.getAttribute('href'),
      ]),
    ).toEqual(links);
    expect(currentLinks).toHaveLength(1);
    expect(currentLinks[0]).toHaveAttribute(
      'href',
      `/records?page=${currentPage}`,
    );
    expect(currentLinks[0]).toHaveTextContent(String(currentPage));
    expect(currentLinks[0].parentElement).toHaveClass('bg-muted');
    expect(currentLinks[0]).toHaveClass('border');
    expect(pagination.querySelectorAll('li.bg-muted')).toHaveLength(1);
    expect(ellipses).toHaveLength(ellipsisCount);
  },
);

test.each([
  { target: 'Previous', expectedCalls: [[2]] },
  { target: '2', expectedCalls: [[2]] },
  { target: '3', expectedCalls: [] },
  { target: '4', expectedCalls: [[4]] },
  { target: 'Next', expectedCalls: [[4]] },
])(
  'should natively prevent and handle callback pagination link $target',
  ({ target, expectedCalls }) => {
    const onPageChange = vi.fn();
    render(
      <Table
        data={[{ id: 'one', value: 'Standard' }]}
        columns={columns}
        pagination={{
          totalPages: 5,
          currentPage: 3,
          rootUrl: '/records',
          onPageChange,
        }}
      />,
    );
    const link = screen.getByRole('link', { name: target });
    const defaultPrevented: boolean[] = [];
    const observeClick = (event: MouseEvent) => {
      defaultPrevented.push(event.defaultPrevented);
    };
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });

    window.addEventListener('click', observeClick);
    link.dispatchEvent(click);
    window.removeEventListener('click', observeClick);

    expect(defaultPrevented).toEqual([true]);
    expect(click.defaultPrevented).toBe(true);
    expect(onPageChange.mock.calls).toEqual(expectedCalls);
  },
);

test.each([
  ['Previous', '/records?page=2', false],
  ['2', '/records?page=2', false],
  ['3', '/records?page=3', true],
  ['4', '/records?page=4', false],
  ['Next', '/records?page=4', false],
])(
  'should preserve the real href and native navigation for %s without a callback',
  (target, href, expectedDefaultPrevented) => {
    render(
      <Table
        data={[{ id: 'one', value: 'Standard' }]}
        columns={columns}
        pagination={{
          totalPages: 5,
          currentPage: 3,
          rootUrl: '/records',
        }}
      />,
    );
    const link = screen.getByRole('link', { name: target });
    const defaultPrevented: boolean[] = [];
    const observeClick = (event: MouseEvent) => {
      defaultPrevented.push(event.defaultPrevented);
      event.preventDefault();
    };
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });

    window.addEventListener('click', observeClick);
    link.dispatchEvent(click);
    window.removeEventListener('click', observeClick);

    expect(link).toHaveAttribute('href', href);
    expect(defaultPrevented).toEqual([expectedDefaultPrevented]);
    expect(click.defaultPrevented).toBe(true);
  },
);

test('should render meaningful headings, custom cells, and stable data order', () => {
  const data = [
    { id: 'second', value: 'Beta', quantity: 2 },
    { id: 'first', value: 'Alpha', quantity: 1 },
  ];
  const detailedColumns = [
    { title: 'Batch', field: 'id' as const },
    { title: 'Quantity', field: 'quantity' as const },
    {
      title: 'Status',
      field: 'value' as const,
      Cell: ({ entry }: { entry: (typeof data)[number] }) => (
        <strong>{entry.value.toUpperCase()}</strong>
      ),
    },
  ];

  render(<Table data={data} columns={detailedColumns} />);

  expect(
    screen.getAllByRole('columnheader').map((heading) => heading.textContent),
  ).toEqual(['Batch', 'Quantity', 'Status']);
  expect(
    screen
      .getAllByRole('row')
      .slice(1)
      .map((row) =>
        within(row)
          .getAllByRole('cell')
          .map((cell) => cell.textContent),
      ),
  ).toEqual([
    ['second', '2', 'BETA'],
    ['first', '1', 'ALPHA'],
  ]);
  expect(screen.getByText('BETA').tagName).toBe('STRONG');
});

test('should render semantic table caption, columns, body, and footer', () => {
  render(
    <TableElement>
      <TableCaption>Monthly quality summary</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Metric</TableHead>
          <TableHead>Value</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>Defect rate</TableCell>
          <TableCell>2.75%</TableCell>
        </TableRow>
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell>Reviewed batches</TableCell>
          <TableCell>20</TableCell>
        </TableRow>
      </TableFooter>
    </TableElement>,
  );

  expect(screen.getByRole('caption')).toHaveTextContent(
    'Monthly quality summary',
  );
  expect(
    screen.getAllByRole('columnheader').map((heading) => heading.textContent),
  ).toEqual(['Metric', 'Value']);
  expect(screen.getAllByRole('cell').map((cell) => cell.textContent)).toEqual([
    'Defect rate',
    '2.75%',
    'Reviewed batches',
    '20',
  ]);
});
