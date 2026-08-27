import { getRewards } from '@/lib/actions';
import RewardsClient from './RewardsClient';

export default async function ParentRewardsPage() {
  const rewards = await getRewards(false); // get all rewards including inactive

  return (
    <div style={{ padding: '2rem 0' }}>
      <RewardsClient rewards={rewards} />
    </div>
  );
}
