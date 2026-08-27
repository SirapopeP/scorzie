import { getUsers, getTags, getRedemptions, getTransactions } from '@/lib/actions';
import { getSession } from '@/lib/auth-actions';
import DashboardClient from './DashboardClient';

export default async function ParentDashboard() {
  const session = await getSession();
  const parentId = session?.id;

  const users = await getUsers();
  const childrenUsers = users.filter(u => u.role === 'CHILD');
  
  const tags = await getTags();
  
  const redemptions = await getRedemptions();
  const pendingRedemptions = redemptions.filter(r => r.status === 'PENDING');

  const transactions = await getTransactions();

  return (
    <div style={{ padding: '2rem 0' }}>
      <DashboardClient 
        childrenUsers={childrenUsers} 
        tags={tags} 
        pendingRedemptions={pendingRedemptions} 
        parentId={parentId as string}
        transactions={transactions}
      />
    </div>
  );
}
