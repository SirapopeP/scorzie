import { getRewardCategories, getRewards, getRedemptions } from '@/lib/actions';
import { getSession } from '@/lib/auth-actions';
import RewardsClient from './RewardsClient';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function ParentRewardsPage() {
  const session = await getSession();
  if (!session || session.role !== 'PARENT') redirect('/');

  const [rewards, storeRewards, redemptions, categories] = await Promise.all([
    getRewards(false),
    getRewards(true),
    getRedemptions(session.id),
    getRewardCategories(),
  ]);

  return (
    <div style={{ padding: '2rem 0' }}>
      <RewardsClient
        role="PARENT"
        currentUserId={session.id}
        pointsBalance={session.pointsBalance}
        rewards={rewards}
        storeRewards={storeRewards}
        redemptions={redemptions}
        categories={categories}
      />
    </div>
  );
}
