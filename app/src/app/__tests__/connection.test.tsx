import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { getConnection } from '@/features/connection/api/get-connection';
import {
  createAbortedConnectionHandler,
  createConnectionHandler,
  createHangingConnectionHandler,
  createInvalidConnectionHandler,
  createUnavailableConnectionHandler,
} from '@/testing/mocks/handlers/connection';
import { server } from '@/testing/mocks/server';

import { ConnectionScreen } from '../_components/connection-screen';
import RootLayout, { metadata } from '../layout';
import ConnectionPage, { dynamic } from '../page';

test('shows the response from the stand-in on the confirmation screen', async () => {
  const standInMessage = '시험용 응답입니다. 변형된 확인 값';
  server.use(createConnectionHandler(standInMessage));

  const page = await ConnectionPage();
  render(<RootLayout>{page}</RootLayout>);

  expect(
    screen.getByRole('heading', { name: '시험용 연결 확인' }),
  ).toBeInTheDocument();
  expect(screen.getByText(standInMessage)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: '다시 확인' })).toHaveAttribute(
    'href',
    '/',
  );
  expect(metadata.title).toBe('시험용 연결 확인');
  expect(dynamic).toBe('force-dynamic');
  expect(document.documentElement.lang).toBe('ko');

  const originalStandInUrl = process.env.STANDIN_API_URL;
  const invalidStandInUrls = [
    'http://127.0.0.1:3102',
    'http://127.0.0.1:3101/connection',
    'http://user@127.0.0.1:3101',
    'http://:password@127.0.0.1:3101',
    'http://127.0.0.1:3101?query=value',
    'http://127.0.0.1:3101#fragment',
  ];

  try {
    process.env.STANDIN_API_URL = 'http://127.0.0.1:3101';
    vi.resetModules();
    await expect(import('@/config/env')).resolves.toMatchObject({
      env: { STANDIN_API_URL: 'http://127.0.0.1:3101' },
    });

    for (const standInUrl of invalidStandInUrls) {
      process.env.STANDIN_API_URL = standInUrl;
      vi.resetModules();
      await expect(import('@/config/env')).rejects.toThrow();
    }
  } finally {
    process.env.STANDIN_API_URL = originalStandInUrl;
    vi.resetModules();
  }
});

test.each([
  {
    mode: 'aborted',
    handler: createAbortedConnectionHandler(),
  },
  {
    mode: 'non-ok',
    handler: createUnavailableConnectionHandler(),
  },
  {
    mode: 'invalid',
    handler: createInvalidConnectionHandler(),
  },
  {
    mode: 'hanging',
    handler: createHangingConnectionHandler(),
  },
])(
  'reports unavailable and invalid responses without exposing the stand-in: $mode',
  { timeout: 10_000 },
  async ({ handler }) => {
    server.use(handler);

    const result = await getConnection();
    render(<ConnectionScreen result={result} />);

    expect(
      screen.getByRole('heading', { name: '시험용 연결 확인' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        '시험용 응답을 불러올 수 없습니다. 잠시 후 다시 열어 주세요.',
      ),
    ).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('127.0.0.1');
    expect(document.body).not.toHaveTextContent('internal');
    expect(document.body).not.toHaveTextContent('내부 응답');
  },
);
