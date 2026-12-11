import { HttpResponse, delay, http } from 'msw';

import { env } from '@/config/env';

export const createConnectionHandler = (
  message = '시험용 응답입니다.',
) => http.get(`${env.STANDIN_API_URL}/connection`, () => HttpResponse.json({ message }));

export const connectionHandlers = [createConnectionHandler()];

export const createAbortedConnectionHandler = () =>
  http.get(`${env.STANDIN_API_URL}/connection`, () => HttpResponse.error());

export const createUnavailableConnectionHandler = () =>
  http.get(`${env.STANDIN_API_URL}/connection`, () =>
    HttpResponse.json(
      { message: 'internal stand-in origin is unavailable' },
      { status: 503 },
    ),
  );

export const createInvalidConnectionHandler = () =>
  http.get(`${env.STANDIN_API_URL}/connection`, () =>
    HttpResponse.json({
      client: 'internal client detail',
      message: 42,
    }),
  );

export const createHangingConnectionHandler = () =>
  http.get(`${env.STANDIN_API_URL}/connection`, async () => {
    await delay('infinite');
    return HttpResponse.json({ message: '늦게 도착한 내부 응답' });
  });
