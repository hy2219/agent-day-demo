import { createHash } from 'node:crypto';

import type { QualityQuestion } from '@/lib/chat-question';

const ttl = 30 * 60 * 1000;
const max = 256;
type Saved = { question: QualityQuestion; expires: number };
const globalForQueries = globalThis as typeof globalThis & { qualityQueries?: Map<string, Saved> };
const queries = (globalForQueries.qualityQueries ??= new Map());

export function saveQuery(question: QualityQuestion) {
  const id = createHash('sha256').update(JSON.stringify(question)).digest('hex').slice(0, 24);
  const now = Date.now();
  for (const [key, entry] of queries) if (entry.expires <= now) queries.delete(key);
  queries.delete(id);
  const oldest = queries.keys().next().value;
  if (queries.size >= max && oldest !== undefined) queries.delete(oldest);
  queries.set(id, { question, expires: now + ttl });
  return id;
}

export function lookupQuery(id: string) {
  const entry = queries.get(id);
  if (!entry || entry.expires <= Date.now()) {
    queries.delete(id);
    return;
  }
  return entry.question;
}
