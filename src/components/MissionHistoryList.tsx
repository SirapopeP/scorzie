'use client';

import StatusBadge from './StatusBadge';
import { useI18n } from '@/components/I18nProvider';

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

function historyStatusDate(submission: MissionHistoryItem) {
  if (submission.status === 'PENDING') return submission.submittedAt;
  return submission.reviewedAt ?? submission.submittedAt;
}

export default function MissionHistoryList({
  submissions,
}: {
  submissions: MissionHistoryItem[];
}) {
  const { dict, t, formatDateTime } = useI18n();

  const historyStatusLabel = (status: string) => {
    if (status === 'APPROVED') return dict.dashboard.approved;
    if (status === 'REJECTED') return dict.dashboard.rejected;
    if (status === 'PENDING') return dict.dashboard.pending;
    return status;
  };

  if (submissions.length === 0) return null;

  return (
    <div style={{ marginBottom: '2rem' }}>
      <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>{dict.dashboard.missions}</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {submissions.slice(0, 8).map((submission) => {
          const awardedPoints = submission.awardedPoints;
          return (
            <div key={submission.id} className="glass-panel" style={{ padding: '1rem', fontSize: '0.9rem' }}>
              <strong>{submission.mission.title}</strong>
              {submission.mission.frequency === 'ONE_TIME' && (
                <div className="text-muted" style={{ fontSize: '0.8rem', marginTop: '0.15rem' }}>
                  {t(dict.common.round, { round: submission.round ?? 1 })}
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
                  <div className="status-points-approved">+{awardedPoints} {dict.common.pts}</div>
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
