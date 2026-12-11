import { Button } from '@repo/ui/button';
import Link from 'next/link';

import { ConnectionResult } from '@/features/connection/api/get-connection';

export const ConnectionScreen = ({
  result,
}: {
  result: ConnectionResult;
}) => {
  return (
    <main>
      <h1>시험용 연결 확인</h1>
      <p>{result.message}</p>
      <Button asChild variant="outline">
        <Link href="/">다시 확인</Link>
      </Button>
    </main>
  );
};
