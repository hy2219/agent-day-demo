import { Meta, StoryObj } from '@storybook/nextjs-vite';

import { Table } from './table';

const meta: Meta<typeof Table> = {
  component: Table,
};

export default meta;

type User = {
  id: string;
  createdAt: number;
  name: string;
  title: string;
  role: string;
  email: string;
};

type Story = StoryObj<typeof Table<User>>;

const data: User[] = [
  {
    id: '1',
    createdAt: Date.now(),
    name: 'Jane Cooper',
    title: 'Regional Paradigm Technician',
    role: 'Admin',
    email: 'jane.cooper@example.com',
  },
  {
    id: '2',
    createdAt: Date.now(),
    name: 'Cody Fisher',
    title: 'Product Directives Officer',
    role: 'Owner',
    email: 'cody.fisher@example.com',
  },
];

export const Default: Story = {
  args: {
    data,
    columns: [
      {
        title: 'Name',
        field: 'name',
      },
      {
        title: 'Title',
        field: 'title',
      },
      {
        title: 'Role',
        field: 'role',
      },
      {
        title: 'Email',
        field: 'email',
      },
    ],
  },
};

export const HighlightedRow: Story = {
  args: {
    data,
    columns: [{ title: 'Name', field: 'name' }],
    getRowClassName: (entry) =>
      entry.id === '2' ? 'bg-destructive/10' : undefined,
    pagination: {
      totalPages: 5,
      currentPage: 3,
      rootUrl: '/records',
      previousLabel: '이전 쪽',
      nextLabel: '다음 쪽',
    },
  },
};

export const EmptyWithCustomMessage: Story = {
  args: {
    data: [],
    columns: [{ title: 'Name', field: 'name' }],
    emptyMessage: '현재 기준에 해당하는 위험 배치가 없습니다.',
  },
};
