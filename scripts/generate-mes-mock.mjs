import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const csv = await readFile(new URL('data/manufacturing_defect_dataset.csv', root), 'utf8');
const [header, ...lines] = csv.trimEnd().split(/\r?\n/);
const columns = header.split(',');
const indices = ['DefectRate', 'QualityScore', 'DefectStatus'].map((name) => {
  const index = columns.indexOf(name);
  if (index < 0) throw new Error(`Missing column: ${name}`);
  return index;
});
const items = lines.map((line, index) => {
  const cells = line.split(',');
  const [defectRate, qualityScore, defectStatus] = indices.map((i) => Number(cells[i]));
  if (cells.length !== columns.length || indices.some((i) => !cells[i].trim()) ||
      !Number.isFinite(defectRate) || !Number.isFinite(qualityScore) || ![0, 1].includes(defectStatus)) {
    throw new Error(`Invalid quality data at row ${index + 1}`);
  }
  return { batchId: `PQ-${String(index + 1).padStart(4, '0')}`, defectRate, qualityScore, defectStatus };
});

const risk = items.filter(({ defectStatus }) => defectStatus === 1);
const average = (key) => items.length ? items.reduce((sum, item) => sum + item[key], 0) / items.length : null;
const pageSize = 20;
const out = (file, content) => writeFile(new URL(`mocks/api/__files/${file}`, root), content);

const pages = Object.fromEntries([['all', items], ['only', risk]].map(([key, rows]) => [
  key,
  Object.fromEntries(Array.from({ length: Math.ceil(rows.length / pageSize) }, (_, index) => [
    String(index + 1), rows.slice(index * pageSize, (index + 1) * pageSize),
  ])),
]));
const totals = { all: items.length, only: risk.length };
const byId = Object.fromEntries(items.map((item) => [item.batchId, item]));

await Promise.all([
  out('quality-summary.json', `${JSON.stringify({
    totalBatches: items.length, riskBatches: risk.length,
    averageDefectRate: average('defectRate'), averageQualityScore: average('qualityScore'),
  }, null, 2)}\n`),
  out('quality-list.hbs', '{{#parseJson "pages"}}\n' +
    JSON.stringify(pages).replaceAll('],"', '],\n"') +
    '\n{{/parseJson}}\n{{#parseJson "totals"}}' + JSON.stringify(totals) + '{{/parseJson}}\n' +
    '{{#assign "risk"}}{{request.query.risk}}{{/assign}}\n' +
    '{{#assign "page"}}{{request.query.page}}{{/assign}}\n' +
    `{"items":{{{toJson (lookup (lookup pages risk) page)}}},"total":{{lookup totals risk}},"page":{{page}},"pageSize":${pageSize}}\n`),
  out('quality-empty.hbs', '{{#parseJson "totals"}}' + JSON.stringify(totals) + '{{/parseJson}}\n' +
    '{{#assign "risk"}}{{request.query.risk}}{{/assign}}\n' +
    `{"items":[],"total":{{lookup totals risk}},"page":{{request.query.page}},"pageSize":${pageSize}}\n`),
  ...Object.entries(pages).map(([key, entries]) => writeFile(
    new URL(`mocks/api/mappings/quality-list-${key}.json`, root),
    `${JSON.stringify({
      priority: 1,
      request: {
        method: 'GET',
        urlPath: '/batches',
        queryParameters: { risk: { equalTo: key }, page: { matches: Object.keys(entries).join('|') || '(?!)' } },
      },
      response: { status: 200, headers: { 'Content-Type': 'application/json' }, bodyFileName: 'quality-list.hbs' },
    }, null, 2)}\n`,
  )),
  out('quality-detail.hbs', '{{#parseJson "batches"}}\n' +
    JSON.stringify(byId).replaceAll('},"', '},\n"') +
    '\n{{/parseJson}}\n{{{toJson (lookup batches request.pathSegments.[1])}}}\n'),
  writeFile(new URL('mocks/api/mappings/quality-detail.json', root), `${JSON.stringify({
    priority: 1,
    request: { method: 'GET', urlPathPattern: `/batches/(?:${items.map((item) => item.batchId).join('|') || '(?!)'})` },
    response: { status: 200, headers: { 'Content-Type': 'application/json' }, bodyFileName: 'quality-detail.hbs' },
  }, null, 2)}\n`),
]);
