'use client';

import type { Spec } from '@json-render/core';
import { defineRegistry, JSONUIProvider, Renderer } from '@json-render/react';
import { useEffect, useState } from 'react';
import { z } from 'zod';

import { Badge } from '../badge';
import { Button } from '../button';
import { Card, CardContent } from '../card';
import { catalog } from '../generative-catalog';
import { TableBody, TableCell, TableElement, TableHead, TableHeader, TableRow } from '../table';

const pageSchema = z.object({
  rows: z.array(z.tuple([z.string(), z.string(), z.string(), z.string()])),
  page: z.int().nonnegative(),
  total: z.int().nonnegative(),
  pageSize: z.int().positive(),
});
type Page = z.infer<typeof pageSchema>;

function DataTable({ query }: { query: string }) {
  const [page, setPage] = useState(0);
  const [loaded, setLoaded] = useState<{ page: number; data?: Page; error?: string }>();

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ id: query, page: String(page) });
    void (async () => {
      try {
        const response = await fetch(`/api/rows?${params}`, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
          cache: 'no-store',
        });
        const body: unknown = await response.json();
        if (!response.ok) {
          const error = z.object({ error: z.string() }).safeParse(body);
          setLoaded({ page, error: error.success ? error.data.error : '표를 불러오지 못했습니다.' });
          return;
        }
        setLoaded({ page, data: pageSchema.parse(body) });
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error('Quality table page failed', error);
        setLoaded({ page, error: '표를 불러오지 못했습니다.' });
      }
    })();
    return () => controller.abort();
  }, [page, query]);

  if (loaded?.page !== page) return <p role="status">표를 불러오는 중입니다…</p>;
  if (!loaded.data) return <div className="space-y-2">
    <p role="alert" className="text-destructive">{loaded.error}</p>
    {page > 0 && <Button variant="outline" size="sm" onClick={() => setPage(page - 1)}>이전</Button>}
  </div>;
  const { rows, total, pageSize } = loaded.data;
  return (
    <div className="grid min-w-0 gap-2">
      {rows.length ? (
        <div className="min-w-0" tabIndex={0} role="region" aria-label="챗봇 답변 표">
          <TableElement className="whitespace-nowrap">
            <TableHeader>
              <TableRow>
                {['배치 번호', '불량률', '품질점수', '위험 여부'].map((head) => (
                  <TableHead key={head} scope="col" className="px-2">{head}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row[0]}>
                  {row.map((cell, index) => <TableCell key={index} className="px-2">{cell}</TableCell>)}
                </TableRow>
              ))}
            </TableBody>
          </TableElement>
        </div>
      ) : <p className="text-muted-foreground">해당 배치가 없습니다.</p>}
      <nav className="flex flex-wrap items-center justify-between gap-2 text-sm" aria-label="답변 표 페이지">
        <span>{total.toLocaleString('ko-KR')}건 · {page + 1} / {Math.max(1, Math.ceil(total / pageSize))} 페이지</span>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>이전</Button>
          <Button size="sm" variant="outline" disabled={(page + 1) * pageSize >= total} onClick={() => setPage(page + 1)}>다음</Button>
        </div>
      </nav>
    </div>
  );
}

const { registry } = defineRegistry(catalog, {
  components: {
    Stack: ({ children }) => <div className="grid min-w-0 justify-items-start gap-2">{children}</div>,
    Card: ({ children }) => <Card className="w-full min-w-0"><CardContent className="grid min-w-0 gap-2 p-3">{children}</CardContent></Card>,
    Text: ({ props }) => <p className="text-sm">{props.text}</p>,
    Badge: ({ props }) => <Badge variant="secondary">{props.label}</Badge>,
    Metric: ({ props }) => <p className="text-xl font-semibold tabular-nums">{props.value}</p>,
    DataTable: ({ props }) => <div className="w-full min-w-0"><DataTable key={props.query} query={props.query} /></div>,
  },
});

export function GenerativeView({ spec }: { spec: Spec }) {
  return (
    <JSONUIProvider registry={registry} initialState={spec.state ?? {}}>
      <Renderer spec={spec} registry={registry} />
    </JSONUIProvider>
  );
}
