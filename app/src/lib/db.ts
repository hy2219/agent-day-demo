import { Pool } from 'pg';

import { getEnv } from '@/config/env';

const globalForDb = globalThis as typeof globalThis & { capaPool?: Pool };

export function getPool() {
  return (globalForDb.capaPool ??= new Pool({
    connectionString: getEnv().DATABASE_URL,
    connectionTimeoutMillis: 3000,
    statement_timeout: 5000,
  }));
}
