import { getChildCouponProposals, getRewardCategories, getRewards, getRedemptions } from '@/lib/actions';
import { getSession } from '@/lib/auth-actions';
import RewardsClient from '@/app/parent/rewards/RewardsClient';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function ChildRewardsPage() {
  const session = await getSession();
  if (!session || session.role !== 'CHILD') redirect('/');

  const [storeRewards, redemptions, categories, proposals] = await Promise.all([
    getRewards(true),
    getRedemptions(session.id),
    getRewardCategories(),
    getChildCouponProposals(),
  ]);

  return (
    <div style={{ padding: '2rem 0' }}>
      <RewardsClient
        role="CHILD"
        currentUserId={session.id}
        pointsBalance={session.pointsBalance}
        rewards={storeRewards}
        storeRewards={storeRewards}
        redemptions={redemptions}
        categories={categories}
        proposals={proposals}
      />
    </div>
  );
}
