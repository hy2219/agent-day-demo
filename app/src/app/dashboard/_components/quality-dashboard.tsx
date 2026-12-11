'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@repo/ui/card';
import { Spinner } from '@repo/ui/spinner';
import { Table } from '@repo/ui/table';

import { useBatches } from '@/features/quality/api/get-batches';
import { useSummary } from '@/features/quality/api/get-summary';

const numberFormatter = new Intl.NumberFormat('en-US');

type SummaryCard = Readonly<{
  title: string;
  value: string;
}>;

export const QualityDashboard = () => {
  const batchesQuery = useBatches();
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
        <h2 id="batch-list-heading" className="text-xl font-semibold">
          배치 품질 목록
        </h2>
        <Table
          data={batchesQuery.data.data}
          columns={[
            { title: '배치 번호', field: 'id' },
            {
              title: '불량률',
              field: 'defectRate',
              Cell: ({ entry }) => <>{entry.defectRate.toFixed(2)}%</>,
            },
            {
              title: '다운타임 비율',
              field: 'downtimePercentage',
              Cell: ({ entry }) => (
                <>{entry.downtimePercentage.toFixed(2)}%</>
              ),
            },
          ]}
        />
      </section>
    </main>
  );
};
