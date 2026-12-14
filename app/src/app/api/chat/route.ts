import { z } from 'zod';

import { qualityQuestion } from '@/lib/chat-question';
import { generateUi, unsupportedSpec } from '@/lib/generate-ui';

export const runtime = 'nodejs';
const input = z.strictObject({
  question: z.string().trim().min(1).max(400),
  history: z.array(z.string().trim().min(1).max(400)).max(6).optional(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return Response.json({ error: '질문 형식이 올바르지 않습니다.' }, { status: 400 });
  }
  const parsed = input.safeParse(body);
  if (!parsed.success) return Response.json({ error: '질문을 1~400자로 입력해 주세요.' }, { status: 400 });
  const question = qualityQuestion(parsed.data.question, parsed.data.history ?? []);
  if (!question) return Response.json({ spec: unsupportedSpec });

  try {
    return Response.json({ spec: await generateUi(question) });
  } catch (error) {
    console.error('Quality chat answer failed', error);
    return Response.json({ error: '챗봇이 답을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.' }, { status: 503 });
  }
}
