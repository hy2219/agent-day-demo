import { Card, CardContent, CardHeader, CardTitle } from '@repo/ui/card';

import type { QualitySummary } from '@/lib/mes';

const count = new Intl.NumberFormat('ko-KR');

export function Summary({ data }: { data: QualitySummary | null }) {
  const metrics = data && [
    { label: '전체 배치', value: `${count.format(data.totalBatches)}건` },
    { label: '위험 배치', value: `${count.format(data.riskBatches)}건`, risk: true },
    { label: '평균 불량률', value: data.averageDefectRate === null ? '—' : `${data.averageDefectRate.toFixed(2)}%` },
    { label: '평균 품질점수', value: data.averageQualityScore?.toFixed(2) ?? '—' },
  ];

  return (
    <section className="space-y-3" aria-labelledby="summary-heading">
      <h2 className="text-xl font-semibold" id="summary-heading">품질 현황 요약</h2>
      {metrics ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {metrics.map(({ label, value, risk }) => (
            <Card key={label}>
              <CardHeader className="p-4 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
              </CardHeader>
              <CardContent className={`p-4 pt-0 text-2xl font-semibold tabular-nums ${risk ? 'text-destructive' : ''}`}>
                {value}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : <p role="alert" className="text-destructive">품질 요약을 불러오지 못했습니다. 잠시 후 새로고침해 주세요.</p>}
    </section>
  );
}
