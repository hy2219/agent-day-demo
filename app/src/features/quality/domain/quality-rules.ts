export type Batch = Readonly<{
  id: string;
  defectRate: number;
  downtimePercentage: number;
}>;

export type QualitySummary = Readonly<{
  totalBatches: number;
  averageDefectRate: number;
  riskBatchCount: number;
  averageDowntimePercentage: number;
}>;

export class WarningThresholdError extends Error {}

export const parseWarningThreshold = (input: string): number => {
  const normalized = input.trim();
  const isDecimal = /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized);
  const threshold = Number(normalized);

  if (
    !isDecimal ||
    !Number.isFinite(threshold) ||
    threshold < 0 ||
    threshold > 100
  ) {
    throw new WarningThresholdError(
      '0~100 사이의 숫자를 입력해 주세요.',
    );
  }

  return threshold;
};

export const isRiskBatch = (defectRate: number, threshold: number): boolean =>
  defectRate > threshold;

export const formatDefectRate = (
  defectRate: number,
  threshold: number,
): string => {
  const rounded = defectRate.toFixed(2);
  const roundedThreshold = threshold.toFixed(2);
  let precision = 2;

  while (
    defectRate !== threshold &&
    rounded === roundedThreshold &&
    precision < 20
  ) {
    precision += 1;
    const current = defectRate.toFixed(precision);
    const currentThreshold = threshold.toFixed(precision);

    if (current !== currentThreshold) {
      return `${current}%`;
    }
  }

  return `${rounded}%`;
};

export const computeQualitySummary = (
  batches: readonly Batch[],
  threshold: number,
): QualitySummary => {
  if (batches.length === 0) {
    throw new Error(
      'Cannot compute a quality summary from an empty batch list.',
    );
  }

  const totals = batches.reduce(
    (summary, batch) => ({
      defectRate: summary.defectRate + batch.defectRate,
      downtimePercentage:
        summary.downtimePercentage + batch.downtimePercentage,
      riskBatchCount:
        summary.riskBatchCount + Number(isRiskBatch(batch.defectRate, threshold)),
    }),
    {
      defectRate: 0,
      downtimePercentage: 0,
      riskBatchCount: 0,
    },
  );

  return {
    totalBatches: batches.length,
    averageDefectRate: totals.defectRate / batches.length,
    riskBatchCount: totals.riskBatchCount,
    averageDowntimePercentage: totals.downtimePercentage / batches.length,
  };
};
