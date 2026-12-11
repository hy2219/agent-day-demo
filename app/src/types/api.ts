export type Batch = Readonly<{
  id: string;
  defectRate: number;
  downtimePercentage: number;
}>;

export type BatchListResponse = Readonly<{
  data: Batch[];
  meta: Readonly<{
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  }>;
}>;

export type QualitySummary = Readonly<{
  totalBatches: number;
  averageDefectRate: number;
  riskBatchCount: number;
  averageDowntimePercentage: number;
}>;
