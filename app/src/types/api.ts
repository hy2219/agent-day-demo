export type Batch = Readonly<{
  id: string;
  defectRate: number;
  downtimePercentage: number;
  actionItem?: ActionItem | null;
}>;

export type ActionStatus = 'open' | 'in_progress' | 'done';

export type ActionItem = Readonly<{
  batchId: string;
  assignee: string;
  content: string;
  status: ActionStatus;
  version: number;
  updatedAt: string;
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
