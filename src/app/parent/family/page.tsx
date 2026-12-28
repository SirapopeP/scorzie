import { getFamilyMembers } from '@/lib/actions';
import { getFamilyTimePools } from '@/lib/time-pool-actions';
import FamilyClient from './FamilyClient';

export const dynamic = 'force-dynamic';

export default async function ParentFamilyPage() {
  const members = await getFamilyMembers();
  const timePools = await getFamilyTimePools();

  return (
    <div style={{ padding: '2rem 0' }}>
      <FamilyClient members={members} timePools={timePools} />
    </div>
  );
}
