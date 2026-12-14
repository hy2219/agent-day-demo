import { readCapa, recordSchema, saveCapa } from '@/lib/capa';
import { batchIdPattern, getBatch } from '@/lib/mes';

export const runtime = 'nodejs';
type Context = { params: Promise<{ batchId: string }> };

function error(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

async function handle(request: Request, context: Context) {
  const { batchId } = await context.params;
  const number = Number(batchId.slice(3));
  if (!batchIdPattern.test(batchId) || number < 1 || number > 2147483647) {
    return error('배치 번호를 확인해 주세요.', 400);
  }

  try {
    const batch = await getBatch(batchId);
    if (!batch) return error('배치를 찾을 수 없습니다.', 404);
    if (batch.batchId !== batchId) throw new Error('MES returned an unexpected batch');
    if (!batch.defectStatus) return error('위험 배치에만 시정조치를 남길 수 있습니다.', 400);
  } catch (cause) {
    console.error('CAPA batch verification failed', cause);
    return error('배치 정보를 불러오지 못했습니다.', 502);
  }

  let input;
  if (request.method === 'PUT') {
    try {
      input = recordSchema.safeParse(await request.json());
    } catch (cause) {
      if (!(cause instanceof SyntaxError)) throw cause;
      return error('조치 내용을 읽을 수 없습니다.', 400);
    }
    if (!input.success) return error('문제·원인·조치 내용을 각각 1~4,000자로 입력해 주세요.', 400);
  }

  try {
    const record = input ? await saveCapa(number, input.data) : await readCapa(number);
    return Response.json({ record }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (cause) {
    console.error('CAPA database request failed', cause);
    return error(input ? '시정조치를 저장하지 못했습니다.' : '시정조치를 불러오지 못했습니다.', 503);
  }
}

export const GET = handle;
export const PUT = handle;
