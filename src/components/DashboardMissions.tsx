'use client';

import { useState } from 'react';
import Link from 'next/link';
import StatusBadge from './StatusBadge';
import CategoryBadge from './CategoryBadge';
import { useI18n } from '@/components/I18nProvider';

export type DashboardMissionCard = {
  id: string;
  title: string;
  description: string | null;
  points: number;
  frequency: string;
  status: 'AVAILABLE' | 'PENDING' | 'COMPLETED';
  completedAt?: Date | string | null;
  createdBy?: { name: string } | null;
  category?: { slug?: string; name: string } | null;
};

const COMPLETED_PREVIEW_COUNT = 2;

function completedTime(mission: DashboardMissionCard) {
  return mission.completedAt ? new Date(mission.completedAt).getTime() : 0;
}

export default function DashboardMissions({
  missions,
  missionNotes,
  submittingMissionId,
  onNoteChange,
  onSubmit,
  allHref,
  hideTitle = false,
}: {
  missions: DashboardMissionCard[];
  missionNotes: Record<string, string>;
  submittingMissionId: string | null;
  onNoteChange: (missionId: string, note: string) => void;
  onSubmit: (missionId: string) => void;
  allHref?: string;
  hideTitle?: boolean;
}) {
  const { dict, t } = useI18n();
  const [completedExpanded, setCompletedExpanded] = useState(false);

  const missionStatusLabel = (mission: DashboardMissionCard) => {
    if (mission.status === 'PENDING') return dict.dashboard.pendingApproval;
    if (mission.status === 'COMPLETED') {
      return mission.frequency === 'DAILY' ? dict.dashboard.completedToday : dict.dashboard.completed;
    }
    return dict.dashboard.available;
  };

  const openMissions = missions.filter((mission) => mission.status !== 'COMPLETED');
  const dailyMissions = openMissions.filter((mission) => mission.frequency === 'DAILY');
  const oneTimeMissions = openMissions.filter((mission) => mission.frequency === 'ONE_TIME');
  const completedMissions = missions
    .filter((mission) => mission.status === 'COMPLETED')
    .sort((a, b) => completedTime(b) - completedTime(a));
  const previewMissions = completedExpanded
    ? completedMissions
    : completedMissions.slice(0, COMPLETED_PREVIEW_COUNT);
  const canToggleCompleted = completedMissions.length > COMPLETED_PREVIEW_COUNT;

  const renderMissionList = (items: DashboardMissionCard[], emptyLabel: string, compact = false) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? '0.65rem' : '1rem' }}>
      {items.length === 0 && <p className="text-muted">{emptyLabel}</p>}
      {items.map((mission) => (
        <div key={mission.id} className="glass-panel" style={{ padding: compact ? '0.9rem 1.1rem' : '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
            <div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0, fontSize: compact ? '1rem' : undefined }}>{mission.title}</h3>
                <span className="btn btn-outline" style={{ padding: '0.15rem 0.65rem', fontSize: '0.75rem' }}>
                  {mission.frequency === 'DAILY' ? dict.common.daily : dict.common.oneTime}
                </span>
                <CategoryBadge category={mission.category} />
              </div>
              {!compact && mission.description && (
                <p className="text-muted" style={{ margin: '0.4rem 0 0' }}>
                  {mission.description}
                </p>
              )}
              <div style={{ color: 'var(--primary)', fontWeight: 'bold', marginTop: '0.4rem' }}>
                {mission.points} {dict.common.pts}
              </div>
              {mission.createdBy && (
                <div className="text-muted" style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>
                  {t(dict.common.fromName, { name: mission.createdBy.name })}
                </div>
              )}
            </div>
            <StatusBadge status={mission.status} label={missionStatusLabel(mission)} />
          </div>
          {mission.status === 'AVAILABLE' && (
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem', flexWrap: 'wrap' }}>
              <input
                className="input-field"
                style={{ flex: 1, minWidth: '180px' }}
                placeholder={dict.dashboard.optionalNote}
                value={missionNotes[mission.id] ?? ''}
                onChange={(e) => onNoteChange(mission.id, e.target.value)}
              />
              <button
                className="btn btn-secondary"
                disabled={submittingMissionId === mission.id}
                onClick={() => onSubmit(mission.id)}
              >
                {submittingMissionId === mission.id ? dict.dashboard.submitting : dict.dashboard.submit}
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );

  return (
    <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem' }}>
      {!hideTitle && (
        <h2 style={{ marginBottom: allHref ? '0.5rem' : '1.5rem' }}>{dict.dashboard.missions}</h2>
      )}
      {allHref && (
        <Link href={allHref} className="section-page-link">
          {dict.dashboard.openMissionsPage}
        </Link>
      )}
      <h3 style={{ marginBottom: '1rem' }}>{dict.dashboard.dailyMissions}</h3>
      {renderMissionList(dailyMissions, dict.dashboard.noDailyMissions)}
      <h3 style={{ margin: '2rem 0 1rem' }}>{dict.dashboard.oneTimeMissions}</h3>
      {renderMissionList(oneTimeMissions, dict.dashboard.noOneTimeMissions)}

      {completedMissions.length > 0 && (
        <div style={{ marginTop: '2rem' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: '1rem',
              alignItems: 'center',
              flexWrap: 'wrap',
              marginBottom: '1rem',
            }}
          >
            <h3 style={{ margin: 0 }}>{dict.dashboard.completed}</h3>
            {canToggleCompleted && (
              <button
                type="button"
                className="btn btn-outline"
                style={{ padding: '0.45rem 1rem', fontSize: '0.9rem' }}
                onClick={() => setCompletedExpanded((current) => !current)}
              >
                {completedExpanded
                  ? dict.common.showLess
                  : t(dict.common.showAll, { count: completedMissions.length })}
              </button>
            )}
          </div>
          {renderMissionList(previewMissions, dict.dashboard.noCompletedMissions, true)}
        </div>
      )}
    </div>
  );
}
