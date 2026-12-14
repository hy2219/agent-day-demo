import { Badge } from '@repo/ui/badge';
import { Button } from '@repo/ui/button';
import { Card, CardContent, CardHeader } from '@repo/ui/card';
import { Link } from '@repo/ui/link';
import { TableBody, TableCell, TableElement, TableHead, TableHeader, TableRow } from '@repo/ui/table';

import {
  getScorecardPage, LONG_DELAY_FROM, LOW_QUALITY_BELOW, SCORECARD_PAGE_SIZE,
} from '@/lib/supplier-scorecard';

import { ImprovementRequestEditor } from './improvement-request-editor';

export const dynamic = 'force-dynamic';
export const metadata = { title: '공급사 품질·납기 스코어카드' };
const pageUrl = (page: number) => `/supplier-scorecard?page=${page}#scorecard-list`;

export default async function SupplierScorecard({ searchParams }: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  const { page: rawPage } = await searchParams;
  const requested = typeof rawPage === 'string' && /^[1-9]\d*$/.test(rawPage) ? Number(rawPage) : 1;
  const page = Number.isSafeInteger(requested) ? requested : 1;
  let data;
  try {
    data = await getScorecardPage(page);
  } catch (cause) {
    console.error('Supplier scorecard page load failed', cause);
  }
  const last = data ? Math.max(1, Math.ceil(data.total / SCORECARD_PAGE_SIZE)) : 1;

  return (
    <main className="mx-auto grid min-w-0 max-w-7xl gap-6 px-4 pb-24 pt-6 sm:px-8 sm:pt-10">
      <header className="space-y-2 border-b pb-5">
        <Button asChild size="sm" variant="outline"><Link href="/">대시보드로 돌아가기</Link></Button>
        <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">공급사 품질·납기 스코어카드</h1>
        <p className="text-muted-foreground">배치별로 단위가 없는 원본 수치를 보고, 필요한 개선 요청을 남기세요.</p>
      </header>
      <section id="scorecard-list" aria-labelledby="scorecard-heading">
        <Card>
          <CardHeader className="gap-2 p-4 sm:p-6">
            <h2 id="scorecard-heading" className="text-xl font-semibold">배치별 품질·납기</h2>
            <p className="text-sm text-muted-foreground">
              공급사 품질이 {LOW_QUALITY_BELOW} 미만이거나 납기 지연이 {LONG_DELAY_FROM} 이상이면 해당 이유를 표시합니다.
            </p>
          </CardHeader>
          <CardContent className="grid min-w-0 gap-4 p-4 pt-0 sm:p-6 sm:pt-0">
            {!data ? <p role="alert" className="text-destructive">스코어카드 자료를 불러오지 못했습니다.</p> : (
              <>
                {data.items.length ? (
                  <TableElement aria-labelledby="scorecard-heading" className="text-xs sm:text-sm">
                    <TableHeader>
                      <TableRow>
                        {['배치 번호', '공급사 품질', '납기 지연', '개선 요청'].map((head) => (
                          <TableHead key={head} scope="col" className="px-1 sm:px-4">{head}</TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.items.map((item) => (
                        <TableRow key={item.batchId} className="tabular-nums">
                          <TableHead scope="row" className="whitespace-nowrap px-1 text-foreground sm:px-4">{item.batchId}</TableHead>
                          <TableCell className="px-1 sm:px-4">
                            <div>{item.supplierQuality}</div>
                            {item.lowQuality && <Badge className="px-1 sm:px-2" variant="destructive">품질 낮음</Badge>}
                          </TableCell>
                          <TableCell className="px-1 sm:px-4">
                            <div>{item.deliveryDelay}</div>
                            {item.longDelay && <Badge className="px-1 sm:px-2" variant="destructive">지연 길음</Badge>}
                          </TableCell>
                          <TableCell className="px-1 sm:px-4">
                            <ImprovementRequestEditor batchId={item.batchId} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </TableElement>
                ) : <p className="text-muted-foreground">{data.total ? '이 페이지에는 배치가 없습니다.' : '표시할 배치가 없습니다.'}</p>}
                <nav aria-label="스코어카드 페이지" className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="text-muted-foreground">
                    {data.total.toLocaleString('ko-KR')}건{page <= last && ` · ${page} / ${last} 페이지`}
                  </span>
                  <div className="flex gap-2">
                    {page > 1 && <Button asChild size="sm" variant="outline"><Link prefetch={false} href={pageUrl(Math.min(last, page - 1))}>이전</Link></Button>}
                    {page < last && <Button asChild size="sm" variant="outline"><Link prefetch={false} href={pageUrl(page + 1)}>다음</Link></Button>}
                  </div>
                </nav>
              </>
            )}
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
