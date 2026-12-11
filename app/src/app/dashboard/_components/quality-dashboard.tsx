'use client';

import { useState, useSyncExternalStore } from 'react';
import { Badge } from '@repo/ui/badge';
import { Button } from '@repo/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@repo/ui/card';
import { Form, InputField, Switch } from '@repo/ui/form';
import { useNotifications } from '@repo/ui/notifications';
import { Spinner } from '@repo/ui/spinner';
import { Table } from '@repo/ui/table';
import { z } from 'zod';

import { paths } from '@/config/paths';
import { useBatches } from '@/features/quality/api/get-batches';
import { useSummary } from '@/features/quality/api/get-summary';
import {
  formatDefectRate,
  isRiskBatch,
  parseWarningThreshold,
} from '@/features/quality/domain/quality-rules';

const numberFormatter = new Intl.NumberFormat('en-US');
const defaultWarningThreshold = 4.5;
const warningThresholdStorageKey = 'quality-dashboard.warning-threshold';
const thresholdInputSchema = z.object({
  threshold: z.string(),
});

const readStoredWarningThreshold = () => {
  try {
    const storedThreshold = window.localStorage.getItem(
      warningThresholdStorageKey,
    );

    return storedThreshold === null
      ? defaultWarningThreshold
      : parseWarningThreshold(storedThreshold);
  } catch {
    return defaultWarningThreshold;
  }
};

const getServerWarningThreshold = () => defaultWarningThreshold;

const subscribeToWarningThreshold = (notify: () => void) => {
  window.addEventListener('storage', notify);

  return () => window.removeEventListener('storage', notify);
};

type SummaryCard = Readonly<{
  title: string;
  value: string;
}>;

export const QualityDashboard = () => {
  const [page, setPage] = useState(1);
  const [riskOnly, setRiskOnly] = useState(false);
  const storedWarningThreshold = useSyncExternalStore(
    subscribeToWarningThreshold,
    readStoredWarningThreshold,
    getServerWarningThreshold,
  );
  const [sessionWarningThreshold, setSessionWarningThreshold] =
    useState<number>();
  const [thresholdError, setThresholdError] = useState<string>();
  const [isRetryingReads, setIsRetryingReads] = useState(false);
  const [retryingReadFailures, setRetryingReadFailures] = useState({
    batches: false,
    summary: false,
  });
  const { addNotification } = useNotifications();
  const warningThreshold =
    sessionWarningThreshold ?? storedWarningThreshold;
  const batchesQuery = useBatches({
    input: { page, threshold: warningThreshold, riskOnly },
  });
  const summaryQuery = useSummary({
    threshold: warningThreshold,
  });

  const saveWarningThreshold = (input: string) => {
    try {
      const nextThreshold = parseWarningThreshold(input);

      setSessionWarningThreshold(nextThreshold);
      setPage(1);
      setThresholdError(undefined);
      try {
        window.localStorage.setItem(
          warningThresholdStorageKey,
          String(nextThreshold),
        );
      } catch {
        addNotification({
          type: 'error',
          title: '경고 기준 저장 실패',
          message:
            '경고 기준을 적용했지만 이 브라우저에 저장하지 못했습니다.',
        });
      }
    } catch (error) {
      setThresholdError(
        error instanceof Error
          ? error.message
          : '0~100 사이의 숫자를 입력해 주세요.',
      );
    }
  };

  const retryFailedReads = async () => {
    if (isRetryingReads) return;

    setRetryingReadFailures({
      batches: batchesQuery.isError,
      summary: summaryQuery.isError,
    });
    setIsRetryingReads(true);
    await Promise.all([
      batchesQuery.isError ? batchesQuery.refetch() : undefined,
      summaryQuery.isError ? summaryQuery.refetch() : undefined,
    ]);
    setIsRetryingReads(false);
    setRetryingReadFailures({ batches: false, summary: false });
  };

  const readError = (
    <div
      role="alert"
      className="flex min-h-40 flex-col items-center justify-center gap-4 text-center"
    >
      <p>배치 품질 정보를 불러오지 못했습니다.</p>
      <Button
        type="button"
        isLoading={isRetryingReads}
        disabled={isRetryingReads}
        aria-busy={isRetryingReads}
        onClick={() => void retryFailedReads()}
      >
        다시 시도
      </Button>
    </div>
  );

  const cards: SummaryCard[] | undefined = summaryQuery.data
    ? [
        {
          title: '전체 배치 수',
          value: numberFormatter.format(summaryQuery.data.totalBatches),
        },
        {
          title: '평균 불량률',
          value: `${summaryQuery.data.averageDefectRate.toFixed(2)}%`,
        },
        {
          title: '위험 배치 수',
          value: numberFormatter.format(summaryQuery.data.riskBatchCount),
        },
        {
          title: '평균 다운타임 비율',
          value: `${summaryQuery.data.averageDowntimePercentage.toFixed(2)}%`,
        },
      ]
    : undefined;
  const batchesReadFailed =
    batchesQuery.isError || retryingReadFailures.batches;
  const summaryReadFailed =
    summaryQuery.isError || retryingReadFailures.summary;
  const bothReadsFailed = batchesReadFailed && summaryReadFailed;

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold">생산 품질 조회</h1>

      <section
        aria-label={
          summaryQuery.isPending && !summaryReadFailed
            ? undefined
            : '품질 요약'
        }
        className="grid grid-cols-4 gap-4"
      >
        {summaryQuery.isPending && !bothReadsFailed ? (
          <div className="col-span-4 flex min-h-40 items-center justify-center">
            <Spinner />
          </div>
        ) : summaryReadFailed && !bothReadsFailed ? (
          <div className="col-span-4">{readError}</div>
        ) : (
          cards?.map((card) => (
            <Card key={card.title}>
              <CardHeader>
                <CardTitle>{card.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold">{card.value}</p>
              </CardContent>
            </Card>
          ))
        )}
      </section>

      <section
        aria-labelledby={
          batchesQuery.isPending && !batchesReadFailed
            ? undefined
            : 'batch-list-heading'
        }
      >
        <div className="flex items-end justify-between gap-4">
          <h2 id="batch-list-heading" className="text-xl font-semibold">
            배치 품질 목록
          </h2>
          <div className="flex items-end gap-4">
            <Form
              id="warning-threshold"
              className="flex items-end gap-2"
              schema={thresholdInputSchema}
              options={{
                values: { threshold: String(warningThreshold) },
              }}
              onSubmit={({ threshold }) => saveWarningThreshold(threshold)}
            >
              {({ register }) => (
                <>
                  <InputField
                    label="경고 기준"
                    registration={register('threshold')}
                    error={
                      thresholdError
                        ? { type: 'validate', message: thresholdError }
                        : undefined
                    }
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    className="w-28"
                    aria-label="경고 기준"
                  />
                  <Button type="submit">경고 기준 저장</Button>
                </>
              )}
            </Form>
            <div className="flex items-center gap-2 pb-2">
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
        </div>
        {bothReadsFailed ? (
          readError
        ) : batchesQuery.isPending ? (
          <div className="flex min-h-80 items-center justify-center">
            <Spinner />
          </div>
        ) : batchesReadFailed ? (
          readError
        ) : (
          <Table
            data={batchesQuery.data.data}
            emptyMessage={
              riskOnly
                ? '현재 기준에 해당하는 위험 배치가 없습니다.'
                : undefined
            }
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
        )}
      </section>
    </main>
  );
};
