import { getSession } from '@/lib/auth-actions';
import { getFamilyHistory, getFamilyOverview } from '@/lib/overview';
import { parseOverviewFilters } from '@/lib/overview-shared';
import { getFamilyTimePools } from '@/lib/time-pool-actions';
import { redirect } from 'next/navigation';
import OverviewClient from './OverviewClient';

export const dynamic = 'force-dynamic';

export default async function OverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await getSession();
  if (!session) redirect('/');

  const filters = parseOverviewFilters(await searchParams);
  const [overview, history, timePools] = await Promise.all([
    getFamilyOverview(filters.month),
    getFamilyHistory(filters),
    getFamilyTimePools(),
  ]);

  return (
    <div style={{ padding: '2rem 0' }}>
      <OverviewClient overview={overview} history={history} filters={filters} timePools={timePools} />
    </div>
  );
}
