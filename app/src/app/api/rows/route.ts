import { readPage } from '@/lib/readonly-db';
import { lookupQuery } from '@/lib/saved-queries';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const id = params.get('id') ?? '';
  const page = params.get('page') ?? '';
  if (!/^[a-f0-9]{24}$/.test(id) || !/^(?:0|[1-9]\d{0,8})$/.test(page)) {
    return Response.json({ error: '표 요청 형식이 올바르지 않습니다.' }, { status: 400 });
  }
  const question = lookupQuery(id);
  if (!question) return Response.json({ error: '표가 만료되었습니다. 다시 질문해 주세요.' }, { status: 404 });
  try {
    return Response.json(await readPage(question, Number(page)), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Quality chat rows failed', error);
    return Response.json({ error: '표 자료를 불러오지 못했습니다.' }, { status: 503 });
  }
}
