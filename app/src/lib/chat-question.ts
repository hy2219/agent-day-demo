export type Scope = 'all' | 'risk' | 'safe';
export type Measure = 'count' | 'defectRate' | 'qualityScore';
export type QualityQuestion = {
  scope: Scope;
  batchId?: string;
} & ({ kind: 'table' } | { kind: 'metric'; measure: Measure });

const risk = /위험|\brisk(?:y)?\b/i;
const safe = /위험\s*(?:아닌|아님|하지\s*않)|비위험|정상\s*배치|\b(?:safe|non[- ]?risky)\b/i;
const all = /전체|모든|모두|\ball\b/i;
const unsupported = /시정|조치|capa|원인|날짜|추이|오늘|어제|내일|이번|지난|부터|이상|이하|초과|미만|상위|하위|최고|최저|최대|최소|합계|비율|작업자|공급|비용|생산량|재고|에너지|가동|안전|\b(?:date|trend|cost|volume|delivery|supplier|inventory|energy|top|bottom|sum|max|min|above|below|percentage|yesterday|today|week|month)\b/i;
const vocabulary = /PQ-\d{4,10}|비위험|위험|정상|아닌|아님|하지\s*않은|전체|모든|모두|생산\s*배치|배치|번호|불량률|품질\s*점수|평균|건수|개수|몇\s*(?:건|개)|목록|리스트|표|그\s*중|그러면|이어서|그럼|어떤|얼마|어떻|어때|보여\s*주|알려\s*주|보여|알려|있나|인가요|입니까|주세요|줘|해\s*줘|해\s*주세요|인가|어|세요|그리고|중|만|은|는|이|가|을|를|의|로|도|요|\b(?:please|show|give|tell|me|what|how|many|is|are|there|count|number|of|the|all|risk|risky|non[- ]?risky|safe|batches?|table|list|avg|average|mean|defect|rate|quality|score|for|and|about|as)\b/gi;

function parse(question: string, previous?: QualityQuestion): QualityQuestion | undefined {
  const text = question.normalize('NFKC').trim();
  if (unsupported.test(text) || /\d/.test(text.replace(/\bPQ-\d{4,10}\b/gi, ''))) return;
  if (text.replace(vocabulary, '').replace(/[\s?!.,~]+/g, '')) return;
  const ids = text.match(/\bPQ-(?:\d{4}|[1-9]\d{4,9})\b/gi) ?? [];
  if (ids.length > 1) return;
  const scope = safe.test(text) ? 'safe' : risk.test(text) ? 'risk' : all.test(text) ? 'all' : undefined;
  const count = /몇\s*(?:건|개|배치)|건수|개수|\b(?:how many|count|number of)\b/i.test(text);
  const avg = /평균|\b(?:avg|average|mean)\b/i.test(text);
  const defect = /불량률|defect rate/i.test(text);
  const score = /품질\s*점수|quality score/i.test(text);
  const table = /표로|목록|리스트|어떤 배치|배치.*보여|배치.*알려|\b(?:list|table|show)\b/i.test(text);
  const followup = /^(?:그중|그\s*중|그러면|이어서|그럼|표로|목록|평균|건수|몇\s*(?:건|개)|불량률|품질\s*점수|what about|and\b)/i.test(text);
  const hasSubject = Boolean(ids.length || scope || defect || score || /배치|\bbatches?\b/i.test(text));
  if (!hasSubject && !(followup && previous)) return;
  if ((avg || count) && defect && score) return;
  const condition = {
    scope: scope ?? (followup ? previous?.scope : undefined) ?? 'all',
    batchId: ids[0]?.toUpperCase() ?? (followup && !scope ? previous?.batchId : undefined),
  } satisfies Pick<QualityQuestion, 'scope' | 'batchId'>;
  if (count) return { ...condition, kind: 'metric', measure: 'count' };
  if ((defect || score) && (avg || ids.length || followup)) {
    return { ...condition, kind: 'metric', measure: defect ? 'defectRate' : 'qualityScore' };
  }
  if (table || ids.length) return { ...condition, kind: 'table' };
  if (followup && scope && previous) return { ...previous, ...condition };
}

export function qualityQuestion(question: string, history: string[]) {
  const previous = history.reduce<QualityQuestion | undefined>((prior, entry) => parse(entry, prior) ?? prior, undefined);
  return parse(question, previous);
}
