'use client';

import { useState } from 'react';
import { Badge } from '@repo/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@repo/ui/card';
import { Switch } from '@repo/ui/form';
import { Spinner } from '@repo/ui/spinner';
import { Table } from '@repo/ui/table';

import { paths } from '@/config/paths';
import { useBatches } from '@/features/quality/api/get-batches';
import { useSummary } from '@/features/quality/api/get-summary';
import {
  formatDefectRate,
  isRiskBatch,
} from '@/features/quality/domain/quality-rules';

const numberFormatter = new Intl.NumberFormat('en-US');
const warningThreshold = 4.5;

type SummaryCard = Readonly<{
  title: string;
  value: string;
}>;

export const QualityDashboard = () => {
  const [page, setPage] = useState(1);
  const [riskOnly, setRiskOnly] = useState(false);
  const batchesQuery = useBatches({
    input: { page, threshold: warningThreshold, riskOnly },
  });
  const summaryQuery = useSummary();

  if (batchesQuery.isPending || summaryQuery.isPending) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <Spinner />
      </main>
    );
  }

  if (batchesQuery.isError || summaryQuery.isError) {
    throw new Error('배치 품질 정보를 불러오지 못했습니다.');
  }

  const summary = summaryQuery.data;
  const cards: SummaryCard[] = [
    {
      title: '전체 배치 수',
      value: numberFormatter.format(summary.totalBatches),
    },
    {
      title: '평균 불량률',
      value: `${summary.averageDefectRate.toFixed(2)}%`,
    },
    {
      title: '위험 배치 수',
      value: numberFormatter.format(summary.riskBatchCount),
    },
    {
      title: '평균 다운타임 비율',
      value: `${summary.averageDowntimePercentage.toFixed(2)}%`,
    },
  ];

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold">생산 품질 조회</h1>

      <section aria-label="품질 요약" className="grid grid-cols-4 gap-4">
        {cards.map((card) => (
          <Card key={card.title}>
            <CardHeader>
              <CardTitle>{card.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold">{card.value}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <section aria-labelledby="batch-list-heading">
        <div className="flex items-center justify-between">
          <h2 id="batch-list-heading" className="text-xl font-semibold">
            배치 품질 목록
          </h2>
          <div className="flex items-center gap-2">
            <Switch
              id="risk-only"
              aria-label="위험 배치만"
              checked={riskOnly}
              onCheckedChange={(checked) => {
                setRiskOnly(checked);
                setPage(1);
              }}
            />
            <label htmlFor="risk-only">위험 배치만</label>
          </div>
        </div>
        <Table
          data={batchesQuery.data.data}
          getRowClassName={(entry) =>
            isRiskBatch(entry.defectRate, warningThreshold)
              ? 'bg-destructive/10'
              : undefined
          }
          columns={[
            { title: '배치 번호', field: 'id' },
            {
              title: '불량률',
              field: 'defectRate',
              Cell: ({ entry }) => (
                <>
                  {formatDefectRate(entry.defectRate, warningThreshold)}
                  {isRiskBatch(entry.defectRate, warningThreshold) && (
                    <Badge variant="destructive" className="ml-2">
                      위험
                    </Badge>
                  )}
                </>
              ),
            },
            {
              title: '다운타임 비율',
              field: 'downtimePercentage',
              Cell: ({ entry }) => (
                <>{entry.downtimePercentage.toFixed(2)}%</>
              ),
            },
          ]}
          pagination={{
            totalPages: batchesQuery.data.meta.totalPages,
            currentPage: batchesQuery.data.meta.page,
            rootUrl: paths.dashboard.getHref(),
            previousLabel: '이전 쪽',
            nextLabel: '다음 쪽',
            onPageChange: setPage,
          }}
        />
      </section>
    </main>
  );
};
