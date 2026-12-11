import { expect, test } from 'vitest';

import {
  computeQualitySummary,
  formatDefectRate,
  isRiskBatch,
  parseWarningThreshold,
} from '../quality-rules';

test('should compute raw arithmetic mean defect rate and downtime percentage across batches', () => {
  const batches = [
    {
      id: 'BATCH-0001',
      defectRate: 3.121492266688973,
      downtimePercentage: 0.05234286658251319,
    },
    {
      id: 'BATCH-0002',
      defectRate: 4.5,
      downtimePercentage: 4.908308213296495,
    },
  ];

  const summary = computeQualitySummary(batches, 4.5);

  expect(summary.averageDefectRate).toBe(
    (3.121492266688973 + 4.5) / batches.length,
  );
  expect(summary.averageDowntimePercentage).toBe(
    (0.05234286658251319 + 4.908308213296495) / batches.length,
  );
});

test('should classify and count risk batches using strict greater-than comparison on pre-rounding defect rates', () => {
  const batches = [
    {
      id: 'BATCH-0001',
      defectRate: 4.499999,
      downtimePercentage: 1,
    },
    {
      id: 'BATCH-0002',
      defectRate: 4.5,
      downtimePercentage: 2,
    },
    {
      id: 'BATCH-0003',
      defectRate: 4.500001,
      downtimePercentage: 3,
    },
  ];

  const risks = batches.map((batch) => isRiskBatch(batch.defectRate, 4.5));
  const summary = computeQualitySummary(batches, 4.5);

  expect(risks).toEqual([false, false, true]);
  expect(summary.riskBatchCount).toBe(1);
});

test('should reject an empty batch list instead of returning zero-valued summary metrics', () => {
  const batches: [] = [];

  const computeEmptySummary = () => computeQualitySummary(batches, 4.5);

  expect(computeEmptySummary).toThrow(
    'Cannot compute a quality summary from an empty batch list.',
  );
});

test('should format defect rates to two decimals and expand precision only when rounding collides with threshold (equal, above, below, and multi-digit delta)', () => {
  const rows = [
    { defectRate: 4.49, threshold: 4.5, expected: '4.49%' },
    { defectRate: 4.5, threshold: 4.5, expected: '4.50%' },
    { defectRate: 4.503809006523755, threshold: 4.5, expected: '4.504%' },
    { defectRate: 4.496, threshold: 4.5, expected: '4.496%' },
    { defectRate: 4.5003, threshold: 4.5, expected: '4.5003%' },
  ];

  rows.forEach(({ defectRate, threshold, expected }) => {
    expect(formatDefectRate(defectRate, threshold)).toBe(expected);
  });
});

test('should parse valid 0 to 100 warning thresholds and reject empty, non-numeric, or out-of-range values', () => {
  const validInputs = ['0', '100', '4.5', '0.0000001', '.5'];
  const invalidInputs = ['', 'text', '-0.1', '100.1', '1e-8', '0x10'];

  const validThresholds = validInputs.map(parseWarningThreshold);

  expect(validThresholds).toEqual([0, 100, 4.5, 0.0000001, 0.5]);
  invalidInputs.forEach((input) => {
    expect(() => parseWarningThreshold(input)).toThrow(
      '0~100 사이의 숫자를 입력해 주세요.',
    );
  });
});
