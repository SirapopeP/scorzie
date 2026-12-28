import { getSession } from '@/lib/auth-actions';
import {
  getUsers,
  getTags,
  getRedemptions,
  getTransactions,
  getPendingMissionSubmissions,
  getMyMissions,
  getRewards,
} from '@/lib/actions';
import { getMyTimePool } from '@/lib/time-pool-actions';
import DashboardClient from './DashboardClient';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function ParentDashboard() {
  const session = await getSession();
  if (!session || session.role !== 'PARENT') redirect('/');

  const users = await getUsers();
  const tags = await getTags();
  const redemptions = await getRedemptions();
  const pendingRedemptions = redemptions.filter((redemption) => redemption.status === 'PENDING');
  const readyToUseRedemptions = redemptions.filter(
    (redemption) => redemption.status === 'APPROVED' && !redemption.usedAt,
  );
  const redemptionHistory = redemptions.filter((redemption) => redemption.status !== 'PENDING');
  const pendingMissions = await getPendingMissionSubmissions();
  const transactions = await getTransactions();
  const myMissionData = await getMyMissions();
  const myRedemptions = await getRedemptions(session.id);
  const myTransactions = await getTransactions(session.id);
  const storeRewards = await getRewards(true);
  const timePool = await getMyTimePool();

  return (
    <div style={{ padding: '2rem 0' }}>
      <DashboardClient
        currentUser={{ id: session.id, name: session.name, pointsBalance: session.pointsBalance }}
        familyMembers={users}
        tags={tags}
        pendingRedemptions={pendingRedemptions}
        readyToUseRedemptions={readyToUseRedemptions}
        redemptionHistory={redemptionHistory}
        pendingMissions={pendingMissions}
        transactions={transactions}
        myMissions={myMissionData.missions}
        myMissionHistory={myMissionData.history}
        myRedemptions={myRedemptions}
        myTransactions={myTransactions}
        storeRewards={storeRewards}
        timePool={timePool}
      />
    </div>
  );
}
