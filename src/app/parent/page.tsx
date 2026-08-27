import { getUsers, getTags, getRedemptions } from '@/lib/actions';
import DashboardClient from './DashboardClient';

export default async function ParentDashboard() {
  const users = await getUsers();
  const childrenUsers = users.filter(u => u.role === 'CHILD');
  
  const tags = await getTags();
  
  const redemptions = await getRedemptions();
  const pendingRedemptions = redemptions.filter(r => r.status === 'PENDING');

  return (
    <div style={{ padding: '2rem 0' }}>
      <DashboardClient 
        childrenUsers={childrenUsers} 
        tags={tags} 
        pendingRedemptions={pendingRedemptions} 
      />
    </div>
  );
}
