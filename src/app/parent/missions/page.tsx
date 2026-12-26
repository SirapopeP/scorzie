import { getAssignableFamilyMembers, getMissions } from '@/lib/actions';
import { getSession } from '@/lib/auth-actions';
import MissionsManager from '@/components/MissionsManager';
import { redirect } from 'next/navigation';

export default async function ParentMissionsPage() {
  const session = await getSession();
  if (!session || session.role !== 'PARENT') redirect('/');

  const missions = await getMissions();
  const assignableMembers = await getAssignableFamilyMembers();

  return (
    <div style={{ padding: '2rem 0' }}>
      <MissionsManager
        missions={missions}
        assignableMembers={assignableMembers}
        currentUserId={session.id}
        canModerateAll
        heading="Manage Missions"
      />
    </div>
  );
}
