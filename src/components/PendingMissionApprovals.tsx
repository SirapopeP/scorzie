'use client';

import { reviewMissionSubmission } from '@/lib/actions';

type PendingMission = {
  id: string;
  note: string | null;
  submittedAt: Date;
  user: { name: string };
  mission: { title: string; points: number; frequency: string };
};

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return 'Something went wrong';
}

export default function PendingMissionApprovals({
  pendingMissions,
  onError,
}: {
  pendingMissions: PendingMission[];
  onError: (message: string) => void;
}) {
  if (pendingMissions.length === 0) return null;

  const handleMissionReview = async (id: string, isApproved: boolean) => {
    onError('');
    try {
      await reviewMissionSubmission(id, isApproved ? 'APPROVED' : 'REJECTED');
    } catch (err) {
      onError(getErrorMessage(err));
    }
  };

  return (
    <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem', border: '1px solid var(--warning)' }}>
      <h2 style={{ color: 'var(--warning)', marginBottom: '1rem' }}>Pending Mission Approvals</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {pendingMissions.map((submission) => (
          <div key={submission.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', background: 'var(--background-start)', padding: '1rem', borderRadius: '8px', flexWrap: 'wrap' }}>
            <div>
              <strong>{submission.user.name}</strong> submitted <strong>{submission.mission.title}</strong> for {submission.mission.points} points.
              <div className="text-muted" style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>
                {submission.mission.frequency === 'DAILY' ? 'Daily' : 'One-time'}
                {submission.note ? ` · Note: ${submission.note}` : ''}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn btn-secondary" onClick={() => handleMissionReview(submission.id, true)}>Approve</button>
              <button className="btn btn-danger" onClick={() => handleMissionReview(submission.id, false)}>Reject</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
