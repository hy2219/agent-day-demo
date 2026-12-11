import { z } from 'zod';

import { env } from '@/config/env';

export const connectionResponseSchema = z.object({
  message: z.string(),
});

export type ConnectionResult = {
  message: string;
};

const unavailableConnection = {
  message: '시험용 응답을 불러올 수 없습니다. 잠시 후 다시 열어 주세요.',
};

export const getConnection = async (): Promise<ConnectionResult> => {
  try {
    const response = await fetch(`${env.STANDIN_API_URL}/connection`, {
      cache: 'no-store',
      method: 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(1_000),
    });

    if (!response.ok) {
      return unavailableConnection;
    }

    return connectionResponseSchema.parse(await response.json());
  } catch {
    return unavailableConnection;
  }
};
