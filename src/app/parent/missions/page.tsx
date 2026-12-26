import { getMissions, getUsers } from '@/lib/actions';
import MissionsClient from './MissionsClient';

export default async function ParentMissionsPage() {
  const missions = await getMissions();
  const users = await getUsers();
  const childrenUsers = users.filter((user) => user.role === 'CHILD');

  return (
    <div style={{ padding: '2rem 0' }}>
      <MissionsClient missions={missions} childrenUsers={childrenUsers} />
    </div>
  );
}
