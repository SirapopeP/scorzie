'use client';

import { useState } from 'react';
import { proposeReward, requestRedemption, submitMission } from '@/lib/actions';
import PendingMissionApprovals from '@/components/PendingMissionApprovals';
import DashboardMissions, { type DashboardMissionCard } from '@/components/DashboardMissions';
import MissionHistoryList, { type MissionHistoryItem } from '@/components/MissionHistoryList';
import StatusBadge from '@/components/StatusBadge';
import BalanceHero from '@/components/BalanceHero';
import CategoryBadge from '@/components/CategoryBadge';
import CategorySelect from '@/components/CategorySelect';
import type { CategoryOption } from '@/lib/category-types';

type Reward = {
  id: string;
  title: string;
  pointsCost: number;
  isActive: boolean;
  category?: { name: string } | null;
};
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
type MissionCard = DashboardMissionCard;
type MissionHistory = MissionHistoryItem;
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

export default function ChildDashboardClient({
  pointsBalance,
  rewards,
  transactions,
  redemptions,
  missions,
  missionHistory,
  pendingMissions,
  rewardCategories,
}: {
  pointsBalance: number;
  rewards: Reward[];
  transactions: Transaction[];
  redemptions: Redemption[];
  missions: MissionCard[];
  missionHistory: MissionHistory[];
  pendingMissions: PendingMission[];
  rewardCategories: CategoryOption[];
}) {
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string>('');
  const [proposeTitle, setProposeTitle] = useState('');
  const [proposeCost, setProposeCost] = useState<number>(10);
  const [proposeCategoryId, setProposeCategoryId] = useState('');
  const [proposing, setProposing] = useState(false);
  const selectedProposeCategory =
    rewardCategories.find((category) => category.id === proposeCategoryId) ?? null;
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
      await proposeReward({
        title: proposeTitle,
        pointsCost: proposeCost,
        categoryId: proposeCategoryId || null,
      });
      setProposeTitle('');
      setProposeCost(10);
      setProposeCategoryId('');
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

  const readyToUseRewards = redemptions.filter((redemption) => redemption.status === 'APPROVED' && !redemption.usedAt);
  const usedRewards = redemptions.filter((redemption) => redemption.status === 'APPROVED' && redemption.usedAt);
  const pendingOrRejected = redemptions.filter((redemption) => redemption.status !== 'APPROVED');

  return (
    <div style={{ padding: '2rem 0' }}>
      <BalanceHero balance={pointsBalance} />

      {error && <div className="error-banner" style={{ marginBottom: '2rem' }}>{error}</div>}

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
              <div key={redemption.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', background: 'var(--panel)', padding: '1rem', borderRadius: '8px', flexWrap: 'wrap' }}>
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

      <DashboardMissions
        missions={missions}
        missionNotes={missionNotes}
        submittingMissionId={submittingMissionId}
        onNoteChange={(missionId, note) => setMissionNotes((current) => ({ ...current, [missionId]: note }))}
        onSubmit={handleSubmitMission}
      />

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '2rem' }}>
        <div>
          <h2 style={{ marginBottom: '1.5rem' }}>Rewards Store</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem', marginBottom: '3rem' }}>
            {rewards.length === 0 && <p className="text-muted">No rewards available yet.</p>}
            {rewards.map((reward) => (
              <div key={reward.id} className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column' }}>
                <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>{reward.title}</h3>
                <div style={{ marginBottom: '0.5rem' }}>
                  <CategoryBadge name={reward.category?.name} />
                </div>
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
            <form onSubmit={handlePropose} style={{ display: 'grid', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>Reward Name</label>
                <input required type="text" className="input-field" value={proposeTitle} onChange={(e) => setProposeTitle(e.target.value)} placeholder="e.g. New Toy" />
              </div>
              <CategorySelect
                id="propose-reward-category"
                categories={rewardCategories}
                value={proposeCategoryId}
                onChange={(categoryId) => {
                  const category = rewardCategories.find((item) => item.id === categoryId);
                  setProposeCategoryId(categoryId);
                  if (category) setProposeCost(category.defaultPoints);
                }}
              />
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>Points Cost</label>
                <input required type="number" min="1" className="input-field" value={proposeCost || ''} onChange={(e) => setProposeCost(Number(e.target.value))} />
                {selectedProposeCategory && (
                  <p className="text-muted" style={{ margin: '0.4rem 0 0', fontSize: '0.85rem' }}>
                    Default: {selectedProposeCategory.defaultPoints} pts — you can adjust
                  </p>
                )}
              </div>
              <button type="submit" className="btn btn-primary" disabled={proposing} style={{ justifySelf: 'start' }}>
                {proposing ? 'Sending...' : 'Propose'}
              </button>
            </form>
          </div>
        </div>

        <div>
          <h2 style={{ marginBottom: '1.5rem' }}>Recent History</h2>

          <MissionHistoryList submissions={missionHistory} />

          {pendingOrRejected.length > 0 && (
            <div style={{ marginBottom: '2rem' }}>
              <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>Requests</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {pendingOrRejected.slice(0, 5).map((redemption) => (
                  <div key={redemption.id} className="glass-panel" style={{ padding: '1rem', fontSize: '0.9rem' }}>
                    <strong>{redemption.reward.title}</strong>
                    <div style={{ marginTop: '0.35rem' }}>
                      <StatusBadge status={redemption.status} />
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
                  <div className={tx.amount > 0 ? 'status-points-approved' : undefined} style={tx.amount > 0 ? undefined : { color: 'var(--danger)', fontWeight: 'bold' }}>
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
