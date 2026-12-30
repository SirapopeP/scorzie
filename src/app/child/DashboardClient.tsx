'use client';

import { useState } from 'react';
import Link from 'next/link';
import { markRedemptionUsed, proposeReward, requestRedemption, submitMission } from '@/lib/actions';
import PendingMissionApprovals from '@/components/PendingMissionApprovals';
import DashboardMissions, { type DashboardMissionCard } from '@/components/DashboardMissions';
import MissionHistoryList, { type MissionHistoryItem } from '@/components/MissionHistoryList';
import StatusBadge from '@/components/StatusBadge';
import BalanceHero from '@/components/BalanceHero';
import TimePoolCard from '@/components/TimePoolCard';
import TimeBonusBadge from '@/components/TimeBonusBadge';
import CategoryBadge from '@/components/CategoryBadge';
import CategorySelect from '@/components/CategorySelect';
import type { CategoryOption } from '@/lib/category-types';
import type { TimePoolView } from '@/lib/time-pool';
import { useI18n } from '@/components/I18nProvider';
import { useRefreshAfterMutation } from '@/components/useRefreshAfterMutation';

type Reward = {
  id: string;
  title: string;
  pointsCost: number;
  timeMinutes?: number;
  isActive: boolean;
  category?: { slug?: string; name: string } | null;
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
  reward: { title: string; timeMinutes?: number };
};

type MissionCard = DashboardMissionCard;
type MissionHistory = MissionHistoryItem;
type PendingMission = {
  id: string;
  note: string | null;
  submittedAt: Date;
  user: { name: string };
  mission: { title: string; points: number; frequency: string };
};

export default function ChildDashboardClient({
  pointsBalance,
  rewards,
  transactions,
  redemptions,
  missions,
  missionHistory,
  pendingMissions,
  rewardCategories,
  timePool,
}: {
  pointsBalance: number;
  rewards: Reward[];
  transactions: Transaction[];
  redemptions: Redemption[];
  missions: MissionCard[];
  missionHistory: MissionHistory[];
  pendingMissions: PendingMission[];
  rewardCategories: CategoryOption[];
  timePool: TimePoolView;
}) {
  const { dict, t, getErrorMessage, formatDateTime, translateReason } = useI18n();
  const refreshAfterMutation = useRefreshAfterMutation();
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [usingId, setUsingId] = useState<string | null>(null);
  const [error, setError] = useState<string>('');
  const [notice, setNotice] = useState('');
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
    setNotice('');
    try {
      await requestRedemption(rewardId);
      refreshAfterMutation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setLoadingId(null);
  };

  const handleUse = async (redemptionId: string) => {
    setUsingId(redemptionId);
    setError('');
    setNotice('');
    try {
      const result = await markRedemptionUsed(redemptionId);
      if (result.addedMinutes > 0) {
        setNotice(t(dict.timePool.addedToPool, { minutes: result.addedMinutes }));
      }
      refreshAfterMutation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setUsingId(null);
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
      alert(dict.dashboard.rewardProposed);
      refreshAfterMutation();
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
      refreshAfterMutation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setSubmittingMissionId(null);
  };

  const readyToUseRewards = redemptions.filter(
    (redemption) => (redemption.status === 'APPROVED' || redemption.status === 'PENDING') && !redemption.usedAt,
  );
  const usedRewards = redemptions.filter(
    (redemption) => (redemption.status === 'APPROVED' || redemption.status === 'PENDING') && redemption.usedAt,
  );
  const rejectedRewards = redemptions.filter((redemption) => redemption.status === 'REJECTED');

  return (
    <div style={{ padding: '2rem 0' }}>
      <div className="dashboard-hero-grid">
        <BalanceHero balance={pointsBalance} />
        <TimePoolCard pool={timePool} />
      </div>

      <div className="glass-panel minigame-entry-card">
        <div>
          <h2>{dict.dashboard.minigameCardTitle}</h2>
          <p className="text-muted">{dict.dashboard.minigameCardBody}</p>
        </div>
        <Link href="/minigame" className="btn btn-primary">
          {dict.dashboard.minigameCardCta}
        </Link>
      </div>

      {error && <div className="error-banner" style={{ marginBottom: '2rem' }}>{error}</div>}
      {notice && (
        <div className="glass-panel" style={{ marginBottom: '2rem', padding: '1rem 1.25rem', border: '1px solid var(--success)', color: 'var(--success)', fontWeight: 700 }}>
          {notice}
        </div>
      )}

      <PendingMissionApprovals pendingMissions={pendingMissions} onError={setError} />

      <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem', border: '1px solid var(--secondary)' }}>
        <h2 style={{ marginBottom: '0.5rem', color: 'var(--secondary)' }}>{dict.dashboard.myCoupons}</h2>
        <Link href="/child/rewards?tab=wallet" className="section-page-link">
          {dict.dashboard.openCouponsPage}
        </Link>
        <p className="text-muted">{dict.dashboard.readyToUseHint}</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '1rem' }}>
          {readyToUseRewards.length === 0 && <p className="text-muted">{dict.dashboard.noUnusedRewards}</p>}
          {readyToUseRewards.map((redemption) => (
            <div key={redemption.id} className="glass-panel" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <h3 style={{ marginBottom: '0.4rem' }}>{redemption.reward.title}</h3>
              <TimeBonusBadge minutes={redemption.reward.timeMinutes} />
              <div style={{ color: 'var(--secondary)', fontWeight: 'bold' }}>{dict.dashboard.readyToUse}</div>
              <div className="text-muted" style={{ fontSize: '0.85rem' }}>
                {t(dict.dashboard.requestedAt, { datetime: formatDateTime(redemption.timestamp) })}
              </div>
              <button
                className="btn btn-secondary"
                style={{ marginTop: 'auto' }}
                disabled={usingId === redemption.id}
                onClick={() => handleUse(redemption.id)}
              >
                {usingId === redemption.id ? dict.common.saving : dict.dashboard.useCoupon}
              </button>
            </div>
          ))}
        </div>
      </div>

      {usedRewards.length > 0 && (
        <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem' }}>
          <h2 style={{ marginBottom: '1rem' }}>{dict.dashboard.usedRewards}</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {usedRewards.map((redemption) => (
              <div key={redemption.id} style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', background: 'var(--panel)', padding: '1rem', borderRadius: '8px', flexWrap: 'wrap' }}>
                <strong>{redemption.reward.title}</strong>
                <div>
                  <div style={{ color: 'var(--text-secondary)', fontWeight: 'bold' }}>{dict.dashboard.used}</div>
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
        allHref="/child/missions?tab=mine"
      />

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '2rem' }}>
        <div>
          <h2 style={{ marginBottom: '0.5rem' }}>{dict.dashboard.rewardsStore}</h2>
          <Link href="/child/rewards?tab=wallet" className="section-page-link">
            {dict.dashboard.openCouponsPage}
          </Link>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem', marginBottom: '3rem' }}>
            {rewards.length === 0 && <p className="text-muted">{dict.dashboard.noRewardsYet}</p>}
            {rewards.map((reward) => (
              <div key={reward.id} className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column' }}>
                <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>{reward.title}</h3>
                <div style={{ marginBottom: '0.5rem' }}>
                  <CategoryBadge category={reward.category} />
                </div>
                <div style={{ color: 'var(--primary)', fontWeight: 'bold', marginBottom: '0.4rem' }}>{reward.pointsCost} {dict.common.pts}</div>
                <div style={{ marginBottom: '1.1rem' }}>
                  <TimeBonusBadge minutes={reward.timeMinutes} />
                </div>
                <button
                  className="btn btn-secondary"
                  style={{ marginTop: 'auto' }}
                  disabled={pointsBalance < reward.pointsCost || loadingId === reward.id}
                  onClick={() => handleRedeem(reward.id)}
                >
                  {loadingId === reward.id ? dict.dashboard.requesting : dict.dashboard.redeem}
                </button>
              </div>
            ))}
          </div>

          <div className="glass-panel" style={{ padding: '2rem' }}>
            <h3 style={{ marginBottom: '1rem' }}>{dict.dashboard.wantSomethingElse}</h3>
            <p className="text-muted" style={{ marginBottom: '1.5rem' }}>{dict.dashboard.proposeHint}</p>
            <form onSubmit={handlePropose} style={{ display: 'grid', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.dashboard.rewardName}</label>
                <input required type="text" className="input-field" value={proposeTitle} onChange={(e) => setProposeTitle(e.target.value)} placeholder={dict.dashboard.rewardNamePlaceholder} />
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
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.dashboard.pointsCost}</label>
                <input required type="number" min="1" className="input-field" value={proposeCost || ''} onChange={(e) => setProposeCost(Number(e.target.value))} />
                {selectedProposeCategory && (
                  <p className="text-muted" style={{ margin: '0.4rem 0 0', fontSize: '0.85rem' }}>
                    {t(dict.missions.defaultPointsHint, { points: selectedProposeCategory.defaultPoints })}
                  </p>
                )}
              </div>
              <button type="submit" className="btn btn-primary" disabled={proposing} style={{ justifySelf: 'start' }}>
                {proposing ? dict.dashboard.sending : dict.dashboard.propose}
              </button>
            </form>
          </div>
        </div>

        <div>
          <h2 style={{ marginBottom: '1.5rem' }}>{dict.dashboard.recentHistory}</h2>

          <MissionHistoryList submissions={missionHistory} />

          {rejectedRewards.length > 0 && (
            <div style={{ marginBottom: '2rem' }}>
              <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>{dict.dashboard.requests}</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {rejectedRewards.slice(0, 5).map((redemption) => (
                  <div key={redemption.id} className="glass-panel" style={{ padding: '1rem', fontSize: '0.9rem' }}>
                    <strong>{redemption.reward.title}</strong>
                    <div style={{ marginTop: '0.35rem' }}>
                      <StatusBadge status="REJECTED" label={dict.dashboard.rejected} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>{dict.dashboard.pointsHeading}</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {transactions.length === 0 && <p className="text-muted">{dict.common.noActivityYet}</p>}
              {transactions.slice(0, 10).map((tx) => (
                <div key={tx.id} className="glass-panel" style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontWeight: 'bold' }}>{tx.tag?.name || translateReason(tx.reason) || dict.common.manual}</div>
                    <div className="text-muted" style={{ fontSize: '0.8rem' }}>
                      {translateReason(tx.reason)}
                      {tx.createdBy && (
                        <div style={{ color: 'var(--primary)', marginTop: '0.2rem', fontWeight: 'bold' }}>
                          {t(dict.common.byName, { name: tx.createdBy.name })}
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
