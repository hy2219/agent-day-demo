import { parseBatchId } from '@/lib/batch-id';
import {
  improvementRequestSchema, readImprovementRequest, saveImprovementRequest,
} from '@/lib/supplier-scorecard';

export const runtime = 'nodejs';
type Context = { params: Promise<{ batchId: string }> };
const headers = { 'Cache-Control': 'no-store' };

function error(message: string, status: number) {
  return Response.json({ error: message }, { status, headers });
}

async function handle(request: Request, { params }: Context) {
  const rowNumber = parseBatchId((await params).batchId);
  if (rowNumber === null) return error('배치 번호를 확인해 주세요.', 400);

  const writing = request.method === 'PUT';
  let input;
  if (writing) {
    try {
      input = improvementRequestSchema.safeParse(await request.json());
    } catch (cause) {
      if (!(cause instanceof SyntaxError)) throw cause;
      return error('요청 내용을 읽을 수 없습니다.', 400);
    }
    if (!input.success) return error('요청 내용을 1~4,000자로 입력해 주세요. 입력할 수 없는 문자는 빼 주세요.', 400);
  }

  try {
    const result = input
      ? await saveImprovementRequest(rowNumber, input.data)
      : await readImprovementRequest(rowNumber);
    if (!result) return error('배치를 찾을 수 없습니다.', 404);
    return Response.json(result, { headers });
  } catch (cause) {
    console.error('Supplier improvement request database operation failed', cause);
    return error(writing ? '개선 요청을 저장하지 못했습니다.' : '개선 요청을 불러오지 못했습니다.', 503);
  }
}

export const GET = handle;
export const PUT = handle;
