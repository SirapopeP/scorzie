'use client';

import { useState } from 'react';
import { proposeReward, requestRedemption, submitMission } from '@/lib/actions';
import PendingMissionApprovals from '@/components/PendingMissionApprovals';

type Reward = { id: string; title: string; pointsCost: number; isActive: boolean };
type Transaction = {
  id: string;
  amount: number;
  reason: string | null;
  tag: { name: string } | null;
  timestamp: Date;
  createdBy?: { name: string } | null;
};
type Redemption = {
  id: string;
  status: string;
  timestamp: Date;
  usedAt: Date | null;
  reward: { title: string };
};

function formatDateTime(value: Date | string) {
  return new Date(value).toLocaleString('en-GB');
}
type MissionCard = {
  id: string;
  title: string;
  description: string | null;
  points: number;
  frequency: string;
  status: 'AVAILABLE' | 'PENDING' | 'COMPLETED';
  createdBy?: { name: string } | null;
};
type MissionHistory = {
  id: string;
  status: string;
  note: string | null;
  reviewerNote: string | null;
  submittedAt: Date;
  mission: { title: string; frequency: string; points: number };
};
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

function missionStatusLabel(mission: MissionCard) {
  if (mission.status === 'PENDING') return 'Pending Approval';
  if (mission.status === 'COMPLETED') {
    return mission.frequency === 'DAILY' ? 'Completed Today' : 'Completed';
  }
  return 'Available';
}

export default function ChildDashboardClient({
  pointsBalance,
  rewards,
  transactions,
  redemptions,
  missions,
  missionHistory,
  pendingMissions,
}: {
  pointsBalance: number;
  rewards: Reward[];
  transactions: Transaction[];
  redemptions: Redemption[];
  missions: MissionCard[];
  missionHistory: MissionHistory[];
  pendingMissions: PendingMission[];
}) {
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string>('');
  const [proposeTitle, setProposeTitle] = useState('');
  const [proposeCost, setProposeCost] = useState<number>(10);
  const [proposing, setProposing] = useState(false);
  const [missionNotes, setMissionNotes] = useState<Record<string, string>>({});
  const [submittingMissionId, setSubmittingMissionId] = useState<string | null>(null);

  const handleRedeem = async (rewardId: string) => {
    setLoadingId(rewardId);
    setError('');
    try {
      await requestRedemption(rewardId);
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setLoadingId(null);
  };

  const handlePropose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposeTitle || proposeCost <= 0) return;
    setProposing(true);
    setError('');
    try {
      await proposeReward({ title: proposeTitle, pointsCost: proposeCost });
      setProposeTitle('');
      setProposeCost(10);
      alert('Reward proposed! A parent will review it soon.');
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setProposing(false);
  };

  const handleSubmitMission = async (missionId: string) => {
    setSubmittingMissionId(missionId);
    setError('');
    try {
      await submitMission(missionId, missionNotes[missionId]);
      setMissionNotes((current) => ({ ...current, [missionId]: '' }));
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setSubmittingMissionId(null);
  };

  const dailyMissions = missions.filter((mission) => mission.frequency === 'DAILY');
  const oneTimeMissions = missions.filter((mission) => mission.frequency === 'ONE_TIME');
  const readyToUseRewards = redemptions.filter((redemption) => redemption.status === 'APPROVED' && !redemption.usedAt);
  const usedRewards = redemptions.filter((redemption) => redemption.status === 'APPROVED' && redemption.usedAt);
  const pendingOrRejected = redemptions.filter((redemption) => redemption.status !== 'APPROVED');

  const renderMissionList = (items: MissionCard[], emptyLabel: string) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {items.length === 0 && <p className="text-muted">{emptyLabel}</p>}
      {items.map((mission) => (
        <div key={mission.id} className="glass-panel" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
            <div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0 }}>{mission.title}</h3>
                <span className="btn btn-outline" style={{ padding: '0.15rem 0.65rem', fontSize: '0.75rem' }}>
                  {mission.frequency === 'DAILY' ? 'Daily' : 'One-time'}
                </span>
              </div>
              {mission.description && <p className="text-muted" style={{ margin: '0.4rem 0 0' }}>{mission.description}</p>}
              <div style={{ color: 'var(--primary)', fontWeight: 'bold', marginTop: '0.4rem' }}>{mission.points} pts</div>
              {mission.createdBy && (
                <div className="text-muted" style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>
                  From {mission.createdBy.name}
                </div>
              )}
            </div>
            <div style={{
              fontWeight: 'bold',
              color: mission.status === 'COMPLETED' ? 'var(--secondary)' : mission.status === 'PENDING' ? 'var(--warning)' : 'var(--primary)',
            }}>
              {missionStatusLabel(mission)}
            </div>
          </div>
          {mission.status === 'AVAILABLE' && (
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem', flexWrap: 'wrap' }}>
              <input
                className="input-field"
                style={{ flex: 1, minWidth: '180px' }}
                placeholder="Optional note"
                value={missionNotes[mission.id] ?? ''}
                onChange={(e) => setMissionNotes((current) => ({ ...current, [mission.id]: e.target.value }))}
              />
              <button
                className="btn btn-secondary"
                disabled={submittingMissionId === mission.id}
                onClick={() => handleSubmitMission(mission.id)}
              >
                {submittingMissionId === mission.id ? 'Submitting...' : 'Submit'}
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );

  return (
    <div style={{ padding: '2rem 0' }}>
      <div className="glass-panel animate-fade-in" style={{ padding: '2rem', textAlign: 'center', marginBottom: '2rem' }}>
        <h2>Your Balance</h2>
        <div style={{ fontSize: '4rem', fontWeight: 'bold', color: 'var(--secondary)', margin: '1rem 0' }}>
          {pointsBalance}
          <span style={{ fontSize: '1.5rem', color: 'var(--text-secondary)', marginLeft: '0.5rem' }}>pts</span>
        </div>
      </div>

      {error && <div style={{ color: 'var(--danger)', padding: '1rem', background: 'rgba(239,68,68,0.1)', borderRadius: '8px', marginBottom: '2rem' }}>{error}</div>}

      <PendingMissionApprovals pendingMissions={pendingMissions} onError={setError} />

      <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem', border: '1px solid var(--secondary)' }}>
        <h2 style={{ marginBottom: '1rem', color: 'var(--secondary)' }}>Ready to Use</h2>
        <p className="text-muted">These approved rewards are still available to claim.</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '1rem' }}>
          {readyToUseRewards.length === 0 && <p className="text-muted">No unused rewards right now.</p>}
          {readyToUseRewards.map((redemption) => (
            <div key={redemption.id} className="glass-panel" style={{ padding: '1.25rem' }}>
              <h3 style={{ marginBottom: '0.4rem' }}>{redemption.reward.title}</h3>
              <div style={{ color: 'var(--secondary)', fontWeight: 'bold' }}>Ready to Use</div>
              <div className="text-muted" style={{ fontSize: '0.85rem', marginTop: '0.35rem' }}>
                Requested {formatDateTime(redemption.timestamp)}
              </div>
            </div>
          ))}
        </div>
      </div>

      {usedRewards.length > 0 && (
        <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem' }}>
          <h2 style={{ marginBottom: '1rem' }}>Used Rewards</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {usedRewards.map((redemption) => (
              <div key={redemption.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', background: 'var(--background-start)', padding: '1rem', borderRadius: '8px', flexWrap: 'wrap' }}>
                <strong>{redemption.reward.title}</strong>
                <div>
                  <div style={{ color: 'var(--text-secondary)', fontWeight: 'bold' }}>Used</div>
                  {redemption.usedAt && (
                    <div className="text-muted" style={{ fontSize: '0.85rem' }}>{formatDateTime(redemption.usedAt)}</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem' }}>
        <h2 style={{ marginBottom: '1.5rem' }}>Missions</h2>
        <h3 style={{ marginBottom: '1rem' }}>Daily Missions</h3>
        {renderMissionList(dailyMissions, 'No daily missions right now.')}
        <h3 style={{ margin: '2rem 0 1rem' }}>One-Time Missions</h3>
        {renderMissionList(oneTimeMissions, 'No one-time missions right now.')}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '2rem' }}>
        <div>
          <h2 style={{ marginBottom: '1.5rem' }}>Rewards Store</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem', marginBottom: '3rem' }}>
            {rewards.length === 0 && <p className="text-muted">No rewards available yet.</p>}
            {rewards.map((reward) => (
              <div key={reward.id} className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column' }}>
                <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>{reward.title}</h3>
                <div style={{ color: 'var(--primary)', fontWeight: 'bold', marginBottom: '1.5rem' }}>{reward.pointsCost} pts</div>
                <button
                  className="btn btn-secondary"
                  style={{ marginTop: 'auto' }}
                  disabled={pointsBalance < reward.pointsCost || loadingId === reward.id}
                  onClick={() => handleRedeem(reward.id)}
                >
                  {loadingId === reward.id ? 'Requesting...' : 'Redeem'}
                </button>
              </div>
            ))}
          </div>

          <div className="glass-panel" style={{ padding: '2rem' }}>
            <h3 style={{ marginBottom: '1rem' }}>Want something else?</h3>
            <p className="text-muted" style={{ marginBottom: '1.5rem' }}>Propose a new reward to your parents!</p>
            <form onSubmit={handlePropose} style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div style={{ flex: 2, minWidth: '180px' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>Reward Name</label>
                <input required type="text" className="input-field" value={proposeTitle} onChange={(e) => setProposeTitle(e.target.value)} placeholder="e.g. New Toy" />
              </div>
              <div style={{ flex: 1, minWidth: '120px' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>Points Cost</label>
                <input required type="number" min="1" className="input-field" value={proposeCost || ''} onChange={(e) => setProposeCost(Number(e.target.value))} />
              </div>
              <button type="submit" className="btn btn-primary" disabled={proposing}>
                {proposing ? 'Sending...' : 'Propose'}
              </button>
            </form>
          </div>
        </div>

        <div>
          <h2 style={{ marginBottom: '1.5rem' }}>Recent History</h2>

          {missionHistory.length > 0 && (
            <div style={{ marginBottom: '2rem' }}>
              <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>Missions</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {missionHistory.slice(0, 8).map((submission) => (
                  <div key={submission.id} className="glass-panel" style={{ padding: '1rem', fontSize: '0.9rem' }}>
                    <strong>{submission.mission.title}</strong>
                    <div style={{
                      color: submission.status === 'APPROVED' ? 'var(--secondary)' : submission.status === 'REJECTED' ? 'var(--danger)' : 'var(--warning)',
                      fontWeight: 'bold',
                      marginTop: '0.25rem',
                    }}>
                      {submission.status}
                    </div>
                    {submission.reviewerNote && <div className="text-muted">{submission.reviewerNote}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {pendingOrRejected.length > 0 && (
            <div style={{ marginBottom: '2rem' }}>
              <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>Requests</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {pendingOrRejected.slice(0, 5).map((redemption) => (
                  <div key={redemption.id} className="glass-panel" style={{ padding: '1rem', fontSize: '0.9rem' }}>
                    <strong>{redemption.reward.title}</strong>
                    <div style={{
                      color: redemption.status === 'REJECTED' ? 'var(--danger)' : 'var(--warning)',
                      fontWeight: 'bold',
                      marginTop: '0.25rem',
                    }}>
                      {redemption.status}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>Points</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {transactions.length === 0 && <p className="text-muted">No activity yet.</p>}
              {transactions.slice(0, 10).map((tx) => (
                <div key={tx.id} className="glass-panel" style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontWeight: 'bold' }}>{tx.tag?.name || tx.reason || 'Manual'}</div>
                    <div className="text-muted" style={{ fontSize: '0.8rem' }}>
                      {tx.reason}
                      {tx.createdBy && (
                        <div style={{ color: 'var(--primary)', marginTop: '0.2rem', fontWeight: 'bold' }}>
                          (By {tx.createdBy.name})
                        </div>
                      )}
                    </div>
                  </div>
                  <div style={{ color: tx.amount > 0 ? 'var(--secondary)' : 'var(--danger)', fontWeight: 'bold' }}>
                    {tx.amount > 0 ? '+' : ''}{tx.amount}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
