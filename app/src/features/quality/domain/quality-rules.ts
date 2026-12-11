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

export const isRiskBatch = (defectRate: number, threshold: number): boolean =>
  defectRate > threshold;
