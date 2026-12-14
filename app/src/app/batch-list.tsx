import { Badge } from '@repo/ui/badge';
import { Button } from '@repo/ui/button';
import { Card, CardContent, CardHeader } from '@repo/ui/card';
import { Link } from '@repo/ui/link';
import { TableBody, TableCell, TableElement, TableHead, TableHeader, TableRow } from '@repo/ui/table';

import type { BatchPage, RiskFilter } from '@/lib/mes';

import { CapaEditor } from './capa-editor';

function listUrl(risk: RiskFilter, page = 1) {
  return `/?risk=${risk}&page=${page}#batches`;
}

export function BatchList({ data, filter }: { data: BatchPage | null; filter: RiskFilter }) {
  const last = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  return (
    <section id="batches" aria-labelledby="batches-heading">
      <Card>
        <CardHeader className="gap-3 p-4 sm:p-6">
          <h2 className="text-xl font-semibold" id="batches-heading">배치 목록</h2>
          <p className="text-sm text-muted-foreground">위험 배치만 골라 문제·원인·조치 내용을 남길 수 있습니다.</p>
          <nav aria-label="배치 보기" className="flex flex-wrap gap-2">
            {(['all', 'only'] as const).map((value) => (
              <Button key={value} asChild size="sm" variant={filter === value ? 'default' : 'outline'}>
                <Link prefetch={false} aria-current={filter === value ? 'true' : undefined} href={listUrl(value)}>
                  {value === 'all' ? '전체 배치' : '위험 배치만'}
                </Link>
              </Button>
            ))}
          </nav>
        </CardHeader>
        <CardContent className="grid min-w-0 gap-4 p-4 pt-0 sm:p-6 sm:pt-0">
          {!data ? <p role="alert" className="text-destructive">배치 목록을 불러오지 못했습니다.</p> : (
            <>
              {data.items.length ? (
                <div className="min-w-0" tabIndex={0} role="region" aria-label="배치 데이터 표">
                  <TableElement className="whitespace-nowrap text-xs sm:text-sm">
                    <TableHeader>
                      <TableRow>
                        {['배치 번호', '불량률', '품질점수', '위험 여부', '시정조치'].map((head) => (
                          <TableHead key={head} scope="col" className="px-1 sm:px-4">{head}</TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.items.map((batch) => (
                        <TableRow key={batch.batchId} className="tabular-nums">
                          <TableCell className="px-1 font-medium sm:px-4">{batch.batchId}</TableCell>
                          <TableCell className="px-1 sm:px-4">{batch.defectRate.toFixed(2)}%</TableCell>
                          <TableCell className="px-1 sm:px-4">{batch.qualityScore.toFixed(2)}</TableCell>
                          <TableCell className="px-1 sm:px-4">
                            <Badge className="px-1 sm:px-2" variant={batch.defectStatus ? 'destructive' : 'secondary'}>
                              {batch.defectStatus ? '위험' : '위험 아님'}
                            </Badge>
                          </TableCell>
                          <TableCell className="px-1 sm:px-4">
                            {batch.defectStatus ? <CapaEditor batchId={batch.batchId} /> : '—'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </TableElement>
                </div>
              ) : <p className="text-muted-foreground">{data.total ? '이 페이지에는 배치가 없습니다.' : filter === 'only' ? '위험 배치가 없습니다.' : '표시할 배치가 없습니다.'}</p>}
              <nav className="flex flex-wrap items-center justify-between gap-2 text-sm" aria-label="배치 페이지">
                <span className="text-muted-foreground">{data.total.toLocaleString('ko-KR')}건 · {data.page} / {last} 페이지</span>
                <div className="flex gap-2">
                  {data.page > 1 && <Button asChild size="sm" variant="outline"><Link prefetch={false} href={listUrl(filter, Math.min(last, data.page - 1))}>이전</Link></Button>}
                  {data.page < last && <Button asChild size="sm" variant="outline"><Link prefetch={false} href={listUrl(filter, data.page + 1)}>다음</Link></Button>}
                </div>
              </nav>
            </>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
