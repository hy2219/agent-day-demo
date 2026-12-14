import { Pool, type PoolClient } from 'pg';

import { getEnv } from '@/config/env';
import type { Measure, QualityQuestion } from '@/lib/chat-question';

const globalForRead = globalThis as typeof globalThis & { qualityReadPool?: Pool };
export const pageSize = 20;

const metricSql: Record<Measure, string> = {
  count: 'count(*)::text',
  defectRate: 'round(avg(defect_rate), 2)::text',
  qualityScore: 'round(avg(quality_score), 2)::text',
};

function qualityFilter({ scope, batchId }: QualityQuestion) {
  const values = [scope === 'all' ? null : scope === 'risk' ? 1 : 0, batchId ?? null];
  return { where: 'WHERE ($1::integer IS NULL OR defect_status = $1) AND ($2::text IS NULL OR batch_id = $2)', values };
}

async function readOnly<T>(operation: (client: PoolClient) => Promise<T>) {
  const pool = (globalForRead.qualityReadPool ??= new Pool({
    connectionString: getEnv().READONLY_DATABASE_URL,
    connectionTimeoutMillis: 3000,
    statement_timeout: 10000,
  }));
  const client = await pool.connect();
  let discard = false;
  try {
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const result = await operation(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    discard = true;
    throw error;
  } finally {
    client.release(discard);
  }
}

export function readMetric(question: Extract<QualityQuestion, { kind: 'metric' }>) {
  const { where, values } = qualityFilter(question);
  return readOnly(async (client) => {
    const result = await client.query<{ value: string | null }>(
      `SELECT ${metricSql[question.measure]} AS value FROM public.batch_quality ${where}`, values,
    );
    return result.rows[0].value;
  });
}

export function readPage(question: QualityQuestion, page: number) {
  const { where, values } = qualityFilter(question);
  return readOnly(async (client) => {
    const count = await client.query<{ total: number }>(
      `SELECT count(*)::integer AS total FROM public.batch_quality ${where}`, values,
    );
    const data = await client.query<{ batch_id: string; defect_rate: string; quality_score: string; defect_status: number }>(
      `SELECT batch_id, round(defect_rate, 2)::text AS defect_rate,
              round(quality_score, 2)::text AS quality_score, defect_status
       FROM public.batch_quality ${where}
       ORDER BY length(batch_id), batch_id LIMIT $3 OFFSET $4`, [...values, pageSize, page * pageSize],
    );
    return {
      rows: data.rows.map((row) => [row.batch_id, `${row.defect_rate}%`, row.quality_score, row.defect_status ? '위험' : '위험 아님']),
      total: count.rows[0].total, page, pageSize,
    };
  });
}
