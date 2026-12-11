import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

import type { Batch } from '@/features/quality/domain/quality-rules';

const csvUrl = new URL(
  '../../../../data/manufacturing_defect_dataset.csv',
  import.meta.url,
);
const csvPath =
  csvUrl.protocol === 'file:'
    ? fileURLToPath(csvUrl)
    : decodeURIComponent(csvUrl.pathname.replace(/^\/@fs/, ''));

let batchesPromise: Promise<readonly Batch[]> | undefined;

const parseBatches = (csv: string): readonly Batch[] => {
  const [header, ...rows] = csv.trim().split('\n');
  const columns = header.split(',');
  const defectRateIndex = columns.indexOf('DefectRate');
  const downtimePercentageIndex = columns.indexOf('DowntimePercentage');

  if (defectRateIndex < 0 || downtimePercentageIndex < 0) {
    throw new Error('The batch CSV is missing required quality columns.');
  }

  return rows.map((row, index) => {
    const values = row.split(',');

    return {
      id: `BATCH-${String(index + 1).padStart(4, '0')}`,
      defectRate: Number(values[defectRateIndex]),
      downtimePercentage: Number(values[downtimePercentageIndex]),
    };
  });
};

export const loadCsvBatches = (): Promise<readonly Batch[]> => {
  batchesPromise ??= readFile(csvPath, 'utf8').then(parseBatches);

  return batchesPromise;
};
