import { z } from 'zod';

import { getPool } from '@/lib/db';

const requiredText = z.string().trim().min(1).max(4000);
export const recordSchema = z.strictObject({
  problem: requiredText,
  cause: requiredText,
  action: requiredText,
});
export type CapaRecord = z.infer<typeof recordSchema>;

export async function readCapa(batchNumber: number) {
  const { rows } = await getPool().query<CapaRecord>(
    'SELECT problem, cause, action FROM capa.corrective_actions WHERE row_number = $1',
    [batchNumber],
  );
  return rows[0] ?? null;
}

export async function saveCapa(batchNumber: number, record: CapaRecord) {
  const { rows } = await getPool().query<CapaRecord>(
    `INSERT INTO capa.corrective_actions (row_number, problem, cause, action)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (row_number) DO UPDATE
     SET problem = EXCLUDED.problem, cause = EXCLUDED.cause, action = EXCLUDED.action
     RETURNING problem, cause, action`,
    [batchNumber, record.problem, record.cause, record.action],
  );
  return rows[0];
}
