import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
} from '@tanstack/react-query';

import { getBatchesQueryOptions } from '@/features/quality/api/get-batches';
import { getSummaryQueryOptions } from '@/features/quality/api/get-summary';

import { QualityDashboard } from './_components/quality-dashboard';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: '생산 품질 조회',
};

const DashboardPage = async () => {
  const queryClient = new QueryClient();

  await Promise.all([
    queryClient.prefetchQuery(getBatchesQueryOptions()),
    queryClient.prefetchQuery(getSummaryQueryOptions()),
  ]);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <QualityDashboard />
    </HydrationBoundary>
  );
};

export default DashboardPage;
