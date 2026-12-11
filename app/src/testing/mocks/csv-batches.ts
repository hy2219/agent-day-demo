import { readFile, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { Batch } from '@/features/quality/domain/quality-rules';

const csvRelativePath = 'data/manufacturing_defect_dataset.csv';

const moduleUrl = new URL(import.meta.url);
const modulePath =
  moduleUrl.protocol === 'file:'
    ? fileURLToPath(moduleUrl)
    : decodeURIComponent(moduleUrl.pathname.replace(/^\/@fs/, ''));

let batchesPromise: Promise<readonly Batch[]> | undefined;

const isMissingPathError = (error: unknown): boolean =>
  error instanceof Error &&
  'code' in error &&
  (error.code === 'ENOENT' || error.code === 'ENOTDIR');

const resolveCsvPath = async (): Promise<string> => {
  let directory = dirname(modulePath);

  while (true) {
    try {
      const manifest = JSON.parse(
        await readFile(join(directory, 'package.json'), 'utf8'),
      ) as { workspaces?: unknown };
      const csvPath = join(directory, csvRelativePath);

      if (Array.isArray(manifest.workspaces) && (await stat(csvPath)).isFile()) {
        return csvPath;
      }
    } catch (error) {
      if (!isMissingPathError(error)) {
        throw error;
      }
    }

    const parentDirectory = resolve(directory, '..');

    if (parentDirectory === directory) {
      throw new Error('Cannot locate the workspace batch CSV.');
    }

    directory = parentDirectory;
  }
};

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
  batchesPromise ??= resolveCsvPath()
    .then((csvPath) => readFile(csvPath, 'utf8'))
    .then(parseBatches);

  return batchesPromise;
};
