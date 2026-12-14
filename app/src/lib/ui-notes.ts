export const uiNotes = [
  'Each input row is one prototype batch. The batch ID denotes input row order, not a real production ID.',
  'Only batch ID, risk status, defect rate, and quality score are available. No dates or corrective actions.',
  'Risk status 1 means 위험 and 0 means 위험 아님. Do not infer risk from another measure.',
  'Defect rate is already in percentage points as displayed; do not multiply by 100. Averages are unweighted.',
  'Use the tool for all metrics and tables. It returns an opaque reference only; the server renders actual values.',
];
