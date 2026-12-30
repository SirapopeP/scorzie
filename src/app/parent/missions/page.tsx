import {
  getAssignableFamilyMembers,
  getMissionCategories,
  getMissions,
  getMyMissions,
  getPendingMissionSubmissions,
} from '@/lib/actions';
import { getSession } from '@/lib/auth-actions';
import MissionsPageClient from '@/components/MissionsPageClient';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function ParentMissionsPage() {
  const session = await getSession();
  if (!session || session.role !== 'PARENT') redirect('/');

  const [managedMissions, myMissionData, assignableMembers, categories, pendingMissions] =
    await Promise.all([
      getMissions(),
      getMyMissions(),
      getAssignableFamilyMembers(),
      getMissionCategories(),
      getPendingMissionSubmissions(),
    ]);

  return (
    <div style={{ padding: '2rem 0' }}>
      <MissionsPageClient
        role="PARENT"
        currentUserId={session.id}
        myMissions={myMissionData.missions}
        myMissionHistory={myMissionData.history}
        managedMissions={managedMissions}
        assignableMembers={assignableMembers}
        categories={categories}
        pendingMissions={pendingMissions}
      />
    </div>
  );
}
