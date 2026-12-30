'use client';

import { useState } from 'react';
import { submitMission } from '@/lib/actions';
import DashboardMissions, { type DashboardMissionCard } from '@/components/DashboardMissions';
import MissionHistoryList, { type MissionHistoryItem } from '@/components/MissionHistoryList';
import { useI18n } from '@/components/I18nProvider';
import { useRefreshAfterMutation } from '@/components/useRefreshAfterMutation';

export default function MyMissionsBoard({
  missions,
  history,
}: {
  missions: DashboardMissionCard[];
  history: MissionHistoryItem[];
}) {
  const { getErrorMessage } = useI18n();
  const refreshAfterMutation = useRefreshAfterMutation();
  const [missionNotes, setMissionNotes] = useState<Record<string, string>>({});
  const [submittingMissionId, setSubmittingMissionId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const handleSubmitMission = async (missionId: string) => {
    setSubmittingMissionId(missionId);
    setError('');
    try {
      await submitMission(missionId, missionNotes[missionId]);
      setMissionNotes((current) => ({ ...current, [missionId]: '' }));
      refreshAfterMutation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setSubmittingMissionId(null);
  };

  return (
    <div>
      {error && (
        <div className="error-banner" style={{ marginBottom: '1.5rem' }}>
          {error}
        </div>
      )}
      <DashboardMissions
        missions={missions}
        missionNotes={missionNotes}
        submittingMissionId={submittingMissionId}
        onNoteChange={(missionId, note) =>
          setMissionNotes((current) => ({ ...current, [missionId]: note }))
        }
        onSubmit={handleSubmitMission}
        hideTitle
      />
      <MissionHistoryList submissions={history} />
    </div>
  );
}
