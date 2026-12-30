'use client';

import { Suspense, useMemo, useState } from 'react';
import MissionsManager from '@/components/MissionsManager';
import MyMissionsBoard from '@/components/MyMissionsBoard';
import PageTabs from '@/components/PageTabs';
import PendingMissionApprovals from '@/components/PendingMissionApprovals';
import { usePersistedTab } from '@/components/usePersistedTab';
import type { DashboardMissionCard } from '@/components/DashboardMissions';
import type { MissionHistoryItem } from '@/components/MissionHistoryList';
import type { CategoryOption } from '@/lib/category-types';
import {
  canSeeCreatedMissionsTab,
  countActiveCreatedMissions,
  countActiveMyMissions,
  countPendingApprovalsForCreatedMissions,
  filterCreatedMissions,
  MISSIONS_TAB_STORAGE_KEY,
  parseMissionsTab,
  type MissionsTab,
} from '@/lib/list-tabs';
import { useI18n } from '@/components/I18nProvider';

type FamilyMember = { id: string; name: string; role: string };
type ManagedMission = {
  id: string;
  title: string;
  description: string | null;
  points: number;
  frequency: string;
  isActive: boolean;
  isArchived?: boolean;
  assignedUserId: string | null;
  createdById: string | null;
  categoryId: string | null;
  assignedUser?: { name: string } | null;
  createdBy?: { name: string } | null;
  category?: { id: string; slug?: string; name: string; defaultPoints?: number } | null;
  round?: number;
  canReopen?: boolean;
  frequencyLocked?: boolean;
};
type PendingMission = {
  id: string;
  missionId?: string;
  note: string | null;
  submittedAt: Date;
  user: { name: string };
  mission: { id?: string; title: string; points: number; frequency: string };
};

const MISSION_TABS: MissionsTab[] = ['mine', 'created'];

function MissionsPageContent({
  role,
  currentUserId,
  myMissions,
  myMissionHistory,
  managedMissions,
  assignableMembers,
  categories,
  pendingMissions,
}: {
  role: 'PARENT' | 'CHILD';
  currentUserId: string;
  myMissions: DashboardMissionCard[];
  myMissionHistory: MissionHistoryItem[];
  managedMissions: ManagedMission[];
  assignableMembers: FamilyMember[];
  categories: CategoryOption[];
  pendingMissions: PendingMission[];
}) {
  const { dict } = useI18n();
  const canSeeCreated = canSeeCreatedMissionsTab();
  const allowedTabs = canSeeCreated ? MISSION_TABS : (['mine'] as MissionsTab[]);
  const [tab, setTab] = usePersistedTab({
    storageKey: MISSIONS_TAB_STORAGE_KEY,
    allowed: allowedTabs,
    fallback: 'mine',
    parse: parseMissionsTab,
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [approvalError, setApprovalError] = useState('');

  const createdMissions = useMemo(
    () => filterCreatedMissions(managedMissions, currentUserId, role),
    [managedMissions, currentUserId, role],
  );
  const familyMissions = useMemo(() => {
    if (role !== 'PARENT') return [];
    const createdIds = new Set(createdMissions.map((mission) => mission.id));
    return managedMissions.filter((mission) => !createdIds.has(mission.id));
  }, [createdMissions, managedMissions, role]);

  const createdIds = createdMissions.map((mission) => mission.id);
  const pendingForCreated = pendingMissions.filter((submission) => {
    const missionId = submission.missionId ?? submission.mission.id;
    return Boolean(missionId && createdIds.includes(missionId));
  });
  const pendingCount = countPendingApprovalsForCreatedMissions(pendingMissions, createdIds);
  const showCreated = canSeeCreated && tab === 'created';

  return (
    <div>
      <div className="page-toolbar">
        <h1>{dict.missions.pageTitle}</h1>
        <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
          {dict.common.addNew}
        </button>
      </div>

      {canSeeCreated && (
        <PageTabs
          tabs={[
            { id: 'mine', label: dict.missions.tabMine, count: countActiveMyMissions(myMissions) },
            {
              id: 'created',
              label: dict.missions.tabCreated,
              count: countActiveCreatedMissions(createdMissions),
              badge: pendingCount,
            },
          ]}
          value={tab}
          onChange={setTab}
          ariaLabel={dict.missions.tabsAria}
          pendingLabel={dict.missions.pendingApprovalsBadge}
        />
      )}

      {tab === 'mine' && <MyMissionsBoard missions={myMissions} history={myMissionHistory} />}

      {showCreated && (
        <div>
          {approvalError && (
            <div className="error-banner" style={{ marginBottom: '1.5rem' }}>
              {approvalError}
            </div>
          )}
          <PendingMissionApprovals pendingMissions={pendingForCreated} onError={setApprovalError} />
          <MissionsManager
            missions={createdMissions}
            assignableMembers={assignableMembers}
            categories={categories}
            currentUserId={currentUserId}
            canModerateAll={role === 'PARENT'}
            createOpen={createOpen}
            onCreateOpenChange={setCreateOpen}
          />
          {familyMissions.length > 0 && (
            <section style={{ marginTop: '2.5rem' }}>
              <h2 style={{ marginBottom: '0.5rem' }}>{dict.missions.familyMissionsTitle}</h2>
              <p className="text-muted" style={{ marginBottom: '1.25rem' }}>
                {dict.missions.familyMissionsHint}
              </p>
              <MissionsManager
                missions={familyMissions}
                assignableMembers={assignableMembers}
                categories={categories}
                currentUserId={currentUserId}
                canModerateAll
                createOpen={false}
                onCreateOpenChange={() => undefined}
              />
            </section>
          )}
        </div>
      )}

      {!showCreated && (
        <MissionsManager
          missions={[]}
          assignableMembers={assignableMembers}
          categories={categories}
          currentUserId={currentUserId}
          canModerateAll={role === 'PARENT'}
          createOpen={createOpen}
          onCreateOpenChange={setCreateOpen}
          hideList
        />
      )}
    </div>
  );
}

export default function MissionsPageClient(props: {
  role: 'PARENT' | 'CHILD';
  currentUserId: string;
  myMissions: DashboardMissionCard[];
  myMissionHistory: MissionHistoryItem[];
  managedMissions: ManagedMission[];
  assignableMembers: FamilyMember[];
  categories: CategoryOption[];
  pendingMissions: PendingMission[];
}) {
  return (
    <Suspense fallback={null}>
      <MissionsPageContent {...props} />
    </Suspense>
  );
}
