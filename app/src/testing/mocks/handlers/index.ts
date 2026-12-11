import { HttpResponse, http } from 'msw';

import { env } from '@/config/env';

import { connectionHandlers } from './connection';
import { qualityHandlers } from './quality';

const denyUnhandledStandInRequests = http.all(
  `${env.STANDIN_API_URL}/*`,
  () => new HttpResponse(null, { status: 403 }),
);

export const handlers = [
  ...connectionHandlers,
  ...qualityHandlers,
  denyUnhandledStandInRequests,
];
