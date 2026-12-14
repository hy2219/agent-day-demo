import { Badge } from '@repo/ui/badge';
import { Button } from '@repo/ui/button';
import { Link } from '@repo/ui/link';

import { getBatches, getSummary, type RiskFilter } from '@/lib/mes';

import { BatchList } from './batch-list';
import { Summary } from './quality-summary';

export const dynamic = 'force-dynamic';

export default async function HomePage({ searchParams }: {
  searchParams: Promise<{ risk?: string | string[]; page?: string | string[] }>;
}) {
  const params = await searchParams;
  const filter: RiskFilter = params.risk === 'only' ? 'only' : 'all';
  const page = typeof params.page === 'string' && /^[1-9]\d{0,14}$/.test(params.page) ? Number(params.page) : 1;
  const [summary, batches] = await Promise.allSettled([getSummary(), getBatches(filter, page)]);
  if (summary.status === 'rejected') console.error('MES summary failed', summary.reason);
  if (batches.status === 'rejected') console.error('MES batches failed', batches.reason);
  return (
    <main className="mx-auto grid min-w-0 max-w-7xl gap-6 px-4 pb-24 pt-6 sm:px-8 sm:pt-10">
      <header className="space-y-2 border-b pb-5">
        <Badge variant="outline">연습용 MES</Badge>
        <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">생산 품질 대시보드</h1>
        <p className="text-muted-foreground">배치 품질을 확인하고 위험 배치에 시정조치(CAPA)를 남기세요.</p>
        <Button asChild size="sm" variant="outline">
          <Link href="/supplier-scorecard">공급사 품질·납기 스코어카드</Link>
        </Button>
      </header>
      <Summary data={summary.status === 'fulfilled' ? summary.value : null} />
      <BatchList data={batches.status === 'fulfilled' ? batches.value : null} filter={filter} />
    </main>
  );
}
