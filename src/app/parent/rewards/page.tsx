import { getRewardCategories, getRewards } from '@/lib/actions';
import RewardsClient from './RewardsClient';

export const dynamic = 'force-dynamic';

export default async function ParentRewardsPage() {
  const rewards = await getRewards(false); // get all rewards including inactive
  const categories = await getRewardCategories();

  return (
    <div style={{ padding: '2rem 0' }}>
      <RewardsClient rewards={rewards} categories={categories} />
    </div>
  );
}
