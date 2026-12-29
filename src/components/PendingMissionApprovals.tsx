'use client';

import { reviewMissionSubmission } from '@/lib/actions';
import { useI18n } from '@/components/I18nProvider';
import { useRefreshAfterMutation } from '@/components/useRefreshAfterMutation';

type PendingMission = {
  id: string;
  note: string | null;
  submittedAt: Date;
  user: { name: string };
  mission: { title: string; points: number; frequency: string };
};

export default function PendingMissionApprovals({
  pendingMissions,
  onError,
}: {
  pendingMissions: PendingMission[];
  onError: (message: string) => void;
}) {
  const { dict, t, getErrorMessage } = useI18n();
  const refreshAfterMutation = useRefreshAfterMutation();

  if (pendingMissions.length === 0) return null;

  const handleMissionReview = async (id: string, isApproved: boolean) => {
    onError('');
    try {
      await reviewMissionSubmission(id, isApproved ? 'APPROVED' : 'REJECTED');
      refreshAfterMutation();
    } catch (err) {
      onError(getErrorMessage(err));
    }
  };

  return (
    <div
      id="pending-mission-approvals"
      className="glass-panel"
      style={{ padding: '2rem', marginBottom: '2rem', border: '1px solid var(--warning)' }}
    >
      <h2 style={{ color: 'var(--warning)', marginBottom: '1rem' }}>{dict.dashboard.pendingMissionApprovals}</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {pendingMissions.map((submission) => (
          <div key={submission.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', background: 'var(--panel)', padding: '1rem', borderRadius: '8px', flexWrap: 'wrap' }}>
            <div>
              {t(dict.dashboard.submittedMission, {
                name: submission.user.name,
                title: submission.mission.title,
                points: submission.mission.points,
              })}
              <div className="text-muted" style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>
                {submission.mission.frequency === 'DAILY' ? dict.common.daily : dict.common.oneTime}
                {submission.note ? ` · ${t(dict.dashboard.notePrefix, { note: submission.note })}` : ''}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn btn-secondary" onClick={() => handleMissionReview(submission.id, true)}>{dict.common.approve}</button>
              <button className="btn btn-danger" onClick={() => handleMissionReview(submission.id, false)}>{dict.common.reject}</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
