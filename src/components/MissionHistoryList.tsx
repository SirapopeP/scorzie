'use client';

import StatusBadge from './StatusBadge';

export type MissionHistoryItem = {
  id: string;
  status: string;
  note: string | null;
  reviewerNote: string | null;
  submittedAt: Date | string;
  reviewedAt: Date | string | null;
  awardedPoints: number | null;
  round?: number;
  mission: { title: string; frequency: string; points: number };
};

function formatDateTime(value: Date | string) {
  return new Date(value).toLocaleString('en-GB');
}

function historyStatusDate(submission: MissionHistoryItem) {
  if (submission.status === 'PENDING') return submission.submittedAt;
  return submission.reviewedAt ?? submission.submittedAt;
}

function historyStatusLabel(status: string) {
  if (status === 'APPROVED') return 'Approved';
  if (status === 'REJECTED') return 'Rejected';
  if (status === 'PENDING') return 'Pending';
  return status;
}

export default function MissionHistoryList({
  submissions,
}: {
  submissions: MissionHistoryItem[];
}) {
  if (submissions.length === 0) return null;

  return (
    <div style={{ marginBottom: '2rem' }}>
      <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>Missions</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {submissions.slice(0, 8).map((submission) => {
          const awardedPoints = submission.awardedPoints;
          return (
            <div key={submission.id} className="glass-panel" style={{ padding: '1rem', fontSize: '0.9rem' }}>
              <strong>{submission.mission.title}</strong>
              {submission.mission.frequency === 'ONE_TIME' && (
                <div className="text-muted" style={{ fontSize: '0.8rem', marginTop: '0.15rem' }}>
                  Round {submission.round ?? 1}
                </div>
              )}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  alignItems: 'center',
                  marginTop: '0.4rem',
                  flexWrap: 'wrap',
                }}
              >
                <StatusBadge status={submission.status} label={historyStatusLabel(submission.status)} />
                {submission.status === 'APPROVED' && awardedPoints != null && (
                  <div className="status-points-approved">+{awardedPoints} pts</div>
                )}
              </div>
              <div className="text-muted" style={{ fontSize: '0.8rem', marginTop: '0.35rem' }}>
                {formatDateTime(historyStatusDate(submission))}
              </div>
              {submission.reviewerNote && <div className="text-muted">{submission.reviewerNote}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
