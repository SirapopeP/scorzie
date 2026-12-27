import { getFamilyMembers } from '@/lib/actions';
import FamilyClient from './FamilyClient';

export const dynamic = 'force-dynamic';

export default async function ParentFamilyPage() {
  const members = await getFamilyMembers();

  return (
    <div style={{ padding: '2rem 0' }}>
      <FamilyClient members={members} />
    </div>
  );
}
