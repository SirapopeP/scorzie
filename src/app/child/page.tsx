import { getSession } from '@/lib/auth-actions';
import { getRewards, getTransactions, getRedemptions } from '@/lib/actions';
import ChildDashboardClient from './DashboardClient';
import { redirect } from 'next/navigation';

export default async function ChildDashboard() {
  const session = await getSession();
  
  if (!session || session.role !== 'CHILD') {
    redirect('/');
  }

  const rewards = await getRewards(true);
  const transactions = await getTransactions(session.id);
  const redemptions = await getRedemptions(session.id);

  return (
    <ChildDashboardClient 
      childId={session.id}
      pointsBalance={session.pointsBalance}
      rewards={rewards}
      transactions={transactions}
      redemptions={redemptions}
    />
  );
}
