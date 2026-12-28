import { getSession } from '@/lib/auth-actions';
import { getRewards, getTransactions, getRedemptions, getMyMissions, getPendingMissionSubmissions, getRewardCategories } from '@/lib/actions';
import { getMyTimePool } from '@/lib/time-pool-actions';
import ChildDashboardClient from './DashboardClient';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function ChildDashboard() {
  const session = await getSession();

  if (!session || session.role !== 'CHILD') {
    redirect('/');
  }

  const rewards = await getRewards(true);
  const transactions = await getTransactions(session.id);
  const redemptions = await getRedemptions(session.id);
  const missionData = await getMyMissions();
  const pendingMissions = await getPendingMissionSubmissions();
  const rewardCategories = await getRewardCategories();
  const timePool = await getMyTimePool();

  return (
    <ChildDashboardClient
      pointsBalance={session.pointsBalance}
      rewards={rewards}
      transactions={transactions}
      redemptions={redemptions}
      missions={missionData.missions}
      missionHistory={missionData.history}
      pendingMissions={pendingMissions}
      rewardCategories={rewardCategories}
      timePool={timePool}
    />
  );
}
