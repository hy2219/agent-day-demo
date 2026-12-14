export const batchIdPattern = /^PQ-(?:\d{4}|[1-9]\d{4,9})$/;

export function parseBatchId(batchId: string): number | null {
  if (!batchIdPattern.test(batchId)) return null;
  const rowNumber = Number(batchId.slice(3));
  return rowNumber >= 1 && rowNumber <= 2147483647 ? rowNumber : null;
}

export function formatBatchId(rowNumber: number): string {
  return `PQ-${String(rowNumber).padStart(4, '0')}`;
}
