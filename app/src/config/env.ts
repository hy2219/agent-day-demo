import { z } from 'zod';

const approvedStandInUrl = 'http://127.0.0.1:3101';
const standInUrl = z.url().refine((value) => {
  const url = new URL(value);

  return (
    url.origin === approvedStandInUrl &&
    url.pathname === '/' &&
    url.username === '' &&
    url.password === '' &&
    url.search === '' &&
    url.hash === ''
  );
});

const envSchema = z.object({
  STANDIN_API_URL: standInUrl.default(approvedStandInUrl),
});

export const env = envSchema.parse({
  STANDIN_API_URL: process.env.STANDIN_API_URL,
});
