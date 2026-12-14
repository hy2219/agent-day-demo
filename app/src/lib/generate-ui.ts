import { CopilotClient, defineTool } from '@github/copilot-sdk';
import { compileSpecStream, validateSpec, type Spec } from '@json-render/core';
import { blocks, catalog } from '@repo/ui/generative-catalog';
import { z } from 'zod';

import { getEnv } from '@/config/env';
import type { QualityQuestion } from '@/lib/chat-question';
import { readMetric, readPage } from '@/lib/readonly-db';
import { saveQuery } from '@/lib/saved-queries';
import { uiNotes } from '@/lib/ui-notes';

const leaf = { children: z.tuple([]).optional() };
const element = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('Stack'), props: blocks.Stack.props, children: z.array(z.string()).max(4) }),
  z.strictObject({ type: z.literal('Card'), props: blocks.Card.props, children: z.array(z.string()).max(4) }),
  z.strictObject({ type: z.literal('Metric'), props: blocks.Metric.props, ...leaf }),
  z.strictObject({ type: z.literal('Badge'), props: blocks.Badge.props, ...leaf }),
  z.strictObject({ type: z.literal('Text'), props: blocks.Text.props, ...leaf }),
  z.strictObject({ type: z.literal('DataTable'), props: blocks.DataTable.props, ...leaf }),
]);
const modelSpec = z.strictObject({ root: z.string(), elements: z.record(z.string().regex(/^[a-z][a-z0-9_-]{0,30}$/), element) });
const format = new Intl.NumberFormat('ko-KR');
const scopes = { all: '전체 배치', safe: '위험이 아닌 배치', risk: '위험 배치' };

export const unsupportedSpec: Spec = {
  root: 'answer',
  elements: {
    answer: { type: 'Text', props: { text: '확인된 배치 번호·위험 여부·불량률·품질점수만 답할 수 있습니다. 예: “위험 배치는 몇 건인가요?” 또는 “위험 배치를 표로 보여 주세요.”' } },
  },
};

let clientStart: Promise<CopilotClient> | undefined;
function getClient() {
  const token = process.env.COPILOT_GITHUB_TOKEN || process.env.GITHUB_TOKEN;
  if (!token) throw new Error('Missing Codespace Copilot token');
  // The host CLI can use a newer protocol; use the SDK's own pinned runtime.
  const env = { ...process.env };
  delete env.COPILOT_CLI_PATH;
  return clientStart ??= (async () => {
    const client = new CopilotClient({ gitHubToken: token, env });
    try {
      await client.start();
      return client;
    } catch (error) {
      clientStart = undefined;
      throw error;
    }
  })();
}

function bindSpec(source: string, question: QualityQuestion, result: { reference: string; value: string }): Spec {
  const parsed = modelSpec.parse(compileSpecStream(source));
  const entries = Object.entries(parsed.elements);
  if (entries.length > 7 || !validateSpec(parsed, { checkOrphans: true }).valid) {
    throw new Error('Invalid chat answer structure');
  }
  const visited = new Set<string>();
  let results = 0;
  const scope = [scopes[question.scope], question.batchId].filter(Boolean).join(' · ');
  const label = question.kind === 'table' ? '배치 품질 목록'
    : question.measure === 'count' ? '배치 건수'
    : `${question.batchId ? '' : '평균 '}${question.measure === 'defectRate' ? '불량률' : '품질점수'}`;
  function bind(key: string) {
    if (visited.has(key) || !Object.hasOwn(parsed.elements, key)) throw new Error('Invalid chat answer tree');
    visited.add(key);
    const node = parsed.elements[key];
    if (node.type === 'Stack' || node.type === 'Card') node.children.forEach(bind);
    if (node.type === 'Badge') {
      if (node.props.label !== 'scope') throw new Error('Unknown scope label');
      node.props.label = scope;
    }
    if (node.type === 'Text') {
      if (node.props.text !== 'label') throw new Error('Unknown answer label');
      node.props.text = label;
    }
    if (node.type === 'Metric') {
      if (question.kind !== 'metric' || node.props.value !== result.reference) throw new Error('Unknown metric reference');
      node.props.value = result.value;
      results++;
    }
    if (node.type === 'DataTable') {
      if (question.kind !== 'table' || node.props.query !== result.reference) throw new Error('Unknown table reference');
      node.props.query = result.value;
      results++;
    }
  }
  bind(parsed.root);
  if (results !== 1) throw new Error('Expected exactly one chat result');
  return parsed;
}

export async function generateUi(question: QualityQuestion) {
  let readResult: Promise<{ reference: string; value: string }> | undefined;
  async function readResultLocally() {
    if (question.kind === 'table') {
      await readPage(question, 0);
      return { reference: 'table_result', value: saveQuery(question) };
    }
    const number = await readMetric(question);
    const value = number === null ? '해당 배치가 없습니다.'
      : question.measure === 'count' ? `${format.format(Number(number))}건`
      : question.measure === 'defectRate' ? `${number}%` : number;
    return { reference: 'metric_result', value };
  }

  const client = await getClient();
  const session = await client.createSession({
    model: getEnv().GENERATIVE_UI_MODEL,
    onPermissionRequest: () => ({ kind: 'denied-by-rules', rules: [] }),
    tools: [defineTool('query_database', {
      description: 'Get the only valid result reference for this request. No inputs.',
      parameters: z.strictObject({}),
      skipPermission: true,
      handler: async () => ({ reference: (await (readResult ??= readResultLocally())).reference }),
    })],
    availableTools: ['query_database'],
    enableConfigDiscovery: false,
    infiniteSessions: { enabled: false },
    systemMessage: {
      mode: 'replace',
      content: catalog.prompt({ customRules: [
        ...uiNotes,
        'Call query_database once before answering. Output only SpecStream JSONL, without Markdown.',
        'Use exactly one Metric or DataTable as requested. Use the returned reference as Metric.value or DataTable.query.',
        'Use Badge.label="scope" and Text.text="label" only. Containers have empty props. Leaf nodes omit children.',
        'Example line: {"op":"add","path":"/root","value":"answer"}',
        'Example line: {"op":"add","path":"/elements/answer","value":{"type":"Stack","props":{},"children":["value"]}}',
        'Example line for Metric: {"op":"add","path":"/elements/value","value":{"type":"Metric","props":{"value":"metric_result"}}}',
      ] }),
    },
  });
  try {
    const block = question.kind === 'table' ? 'DataTable' : 'Metric';
    const response = await session.sendAndWait({
      prompt: `Build an answer using one ${block}. Include a scope Badge and a label Text. Use only references from the authorized tool.`,
    }, 75_000);
    if (!response || !readResult) throw new Error('Copilot did not produce a tool-backed answer');
    return bindSpec(response.data.content, question, await readResult);
  } finally {
    await session.disconnect();
  }
}
