import { z } from 'zod';

import { formatBatchId } from '@/lib/batch-id';
import { getPool } from '@/lib/db';

export const SCORECARD_PAGE_SIZE = 20;
export const LOW_QUALITY_BELOW = 85;
export const LONG_DELAY_FROM = 4;

type ScorecardRow = {
  rowNumber: number;
  supplierQuality: string;
  deliveryDelay: number;
  lowQuality: boolean;
  longDelay: boolean;
};

export async function getScorecardPage(page: number) {
  const pool = getPool();
  const offset = (BigInt(page) - 1n) * BigInt(SCORECARD_PAGE_SIZE);
  const [list, count] = await Promise.all([
    pool.query<ScorecardRow>(
      `SELECT row_number AS "rowNumber", supplier_quality::text AS "supplierQuality",
              delivery_delay AS "deliveryDelay", supplier_quality < $1::numeric AS "lowQuality",
              delivery_delay >= $2::integer AS "longDelay"
       FROM quality_batches
       ORDER BY row_number
       LIMIT $3 OFFSET $4`,
      [LOW_QUALITY_BELOW, LONG_DELAY_FROM, SCORECARD_PAGE_SIZE, offset.toString()],
    ),
    pool.query<{ total: number }>('SELECT count(*)::integer AS total FROM quality_batches'),
  ]);
  return {
    items: list.rows.map(({ rowNumber, ...item }) => ({ batchId: formatBatchId(rowNumber), ...item })),
    total: count.rows[0].total,
  };
}

export const improvementRequestSchema = z.object({
  requestText: z.string().trim().min(1).max(4000).refine((text) => !text.includes('\0')),
});
type ImprovementRequest = z.infer<typeof improvementRequestSchema>;

export async function readImprovementRequest(rowNumber: number) {
  const { rows } = await getPool().query<{ requestText: string | null }>(
    `SELECT r.request_text AS "requestText"
     FROM quality_batches b
     LEFT JOIN supplier.improvement_requests r USING (row_number)
     WHERE b.row_number = $1`,
    [rowNumber],
  );
  const row = rows[0];
  if (!row) return null;
  return { record: row.requestText === null ? null : { requestText: row.requestText } };
}

export async function saveImprovementRequest(rowNumber: number, input: ImprovementRequest) {
  const { rows } = await getPool().query<ImprovementRequest>(
    `INSERT INTO supplier.improvement_requests (row_number, request_text)
     SELECT row_number, $2 FROM quality_batches WHERE row_number = $1
     ON CONFLICT (row_number) DO UPDATE SET request_text = excluded.request_text
     RETURNING request_text AS "requestText"`,
    [rowNumber, input.requestText],
  );
  return rows[0] ? { record: rows[0] } : null;
}
