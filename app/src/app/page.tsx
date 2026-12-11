import { getConnection } from '@/features/connection/api/get-connection';

import { ConnectionScreen } from './_components/connection-screen';

const ConnectionPage = async () => {
  const result = await getConnection();

  return <ConnectionScreen result={result} />;
};

export default ConnectionPage;

export const dynamic = 'force-dynamic';
