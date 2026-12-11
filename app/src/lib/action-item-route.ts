import { NextResponse } from 'next/server';

export const hasJsonContentType = (request: Request) => {
  const contentType = request.headers.get('Content-Type');

  return (
    contentType !== null &&
    /^application\/json(?:\s*;\s*charset\s*=\s*(?:"utf-8"|utf-8))?\s*$/i.test(
      contentType,
    )
  );
};

export const actionItemNoStoreJson = (
  body: unknown,
  status: number,
) =>
  NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
