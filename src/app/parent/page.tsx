import { getUsers, getTags, getRedemptions, getTransactions, getPendingMissionSubmissions } from '@/lib/actions';
import DashboardClient from './DashboardClient';

export default async function ParentDashboard() {
  const users = await getUsers();
  const childrenUsers = users.filter((user) => user.role === 'CHILD');
  const tags = await getTags();
  const redemptions = await getRedemptions();
  const pendingRedemptions = redemptions.filter((redemption) => redemption.status === 'PENDING');
  const readyToUseRedemptions = redemptions.filter(
    (redemption) => redemption.status === 'APPROVED' && !redemption.usedAt,
  );
  const redemptionHistory = redemptions.filter((redemption) => redemption.status !== 'PENDING');
  const pendingMissions = await getPendingMissionSubmissions();
  const transactions = await getTransactions();

  return (
    <div style={{ padding: '2rem 0' }}>
      <DashboardClient
        childrenUsers={childrenUsers}
        tags={tags}
        pendingRedemptions={pendingRedemptions}
        readyToUseRedemptions={readyToUseRedemptions}
        redemptionHistory={redemptionHistory}
        pendingMissions={pendingMissions}
        transactions={transactions}
      />
    </div>
  );
}
