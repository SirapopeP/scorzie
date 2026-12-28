'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  addPoints,
  markRedemptionUsed,
  requestRedemption,
  submitMission,
  undoRedemptionUsed,
  updateRedemptionStatus,
} from '@/lib/actions';
import PendingMissionApprovals from '@/components/PendingMissionApprovals';
import DashboardMissions, { type DashboardMissionCard } from '@/components/DashboardMissions';
import MissionHistoryList, { type MissionHistoryItem } from '@/components/MissionHistoryList';
import StatusBadge from '@/components/StatusBadge';
import BalanceHero from '@/components/BalanceHero';
import TimePoolCard from '@/components/TimePoolCard';
import TimeBonusBadge from '@/components/TimeBonusBadge';
import CategoryBadge from '@/components/CategoryBadge';
import Modal from '@/components/Modal';
import type { TimePoolView } from '@/lib/time-pool';
import { useI18n } from '@/components/I18nProvider';
import { useRefreshAfterMutation } from '@/components/useRefreshAfterMutation';

type User = { id: string; name: string; pointsBalance: number; role?: string };
type Tag = { id: string; name: string; type: string };
type Redemption = {
  id: string;
  status: string;
  timestamp: Date;
  usedAt: Date | null;
  usedBy?: { name: string } | null;
  userId?: string;
  pointsCost?: number | null;
  reward: { title: string; pointsCost: number; timeMinutes?: number };
  user: { id?: string; name: string };
};
type PendingMission = {
  id: string;
  note: string | null;
  submittedAt: Date;
  user: { name: string };
  mission: { title: string; points: number; frequency: string };
};
type Transaction = {
  id: string;
  amount: number;
  reason: string | null;
  tag: { name: string } | null;
  timestamp: Date;
  createdBy?: { name: string } | null;
  userId: string;
};
type Reward = {
  id: string;
  title: string;
  pointsCost: number;
  timeMinutes?: number;
  isActive: boolean;
  category?: { slug?: string; name: string } | null;
};
type MissionCard = DashboardMissionCard;
type MissionHistory = MissionHistoryItem;

export default function DashboardClient({
  currentUser,
  familyMembers,
  tags,
  pendingRedemptions,
  readyToUseRedemptions,
  redemptionHistory,
  pendingMissions,
  transactions,
  myMissions,
  myMissionHistory,
  myRedemptions,
  myTransactions,
  storeRewards,
  timePool,
}: {
  currentUser: User;
  familyMembers: User[];
  tags: Tag[];
  pendingRedemptions: Redemption[];
  readyToUseRedemptions: Redemption[];
  redemptionHistory: Redemption[];
  pendingMissions: PendingMission[];
  transactions: Transaction[];
  myMissions: MissionCard[];
  myMissionHistory: MissionHistory[];
  myRedemptions: Redemption[];
  myTransactions: Transaction[];
  storeRewards: Reward[];
  timePool: TimePoolView;
}) {
  const { dict, t, getErrorMessage, formatDateTime, formatDate, translateReason } = useI18n();
  const refreshAfterMutation = useRefreshAfterMutation();
  const [tab, setTab] = useState<'mine' | 'admin'>('mine');
  const [selectedMember, setSelectedMember] = useState<User | null>(null);
  const [amount, setAmount] = useState<number>(0);
  const [actionType, setActionType] = useState<'ADD' | 'DEDUCT'>('ADD');
  const [selectedTagId, setSelectedTagId] = useState<string>('');
  const [newTagName, setNewTagName] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [missionNotes, setMissionNotes] = useState<Record<string, string>>({});
  const [submittingMissionId, setSubmittingMissionId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const otherPendingRedemptions = pendingRedemptions.filter((redemption) => redemption.user.id !== currentUser.id && redemption.userId !== currentUser.id);
  const ownPendingRedemptions = pendingRedemptions.filter((redemption) => redemption.user.id === currentUser.id || redemption.userId === currentUser.id);
  const readyToUseMine = myRedemptions.filter((redemption) => redemption.status === 'APPROVED' && !redemption.usedAt);
  const usedMine = myRedemptions.filter((redemption) => redemption.status === 'APPROVED' && redemption.usedAt);
  const pendingOrRejectedMine = myRedemptions.filter((redemption) => redemption.status !== 'APPROVED');

  const handlePointsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember || amount <= 0) return;
    setLoading(true);
    setError('');

    const finalAmount = actionType === 'ADD' ? amount : -amount;

    try {
      await addPoints({
        userId: selectedMember.id,
        amount: finalAmount,
        reason,
        tagId: selectedTagId || undefined,
        newTagName: newTagName || undefined,
      });
      setSelectedMember(null);
      setAmount(0);
      setReason('');
      setSelectedTagId('');
      setNewTagName('');
      refreshAfterMutation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setLoading(false);
  };

  const handleApprove = async (id: string, isApproved: boolean) => {
    setError('');
    try {
      await updateRedemptionStatus(id, isApproved ? 'APPROVED' : 'REJECTED');
      refreshAfterMutation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleMarkUsed = async (id: string) => {
    setError('');
    setNotice('');
    try {
      const result = await markRedemptionUsed(id);
      if (result.addedMinutes > 0) {
        setNotice(t(dict.timePool.addedToPool, { minutes: result.addedMinutes }));
      }
      refreshAfterMutation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleUndoUsed = async (id: string) => {
    setError('');
    try {
      await undoRedemptionUsed(id);
      refreshAfterMutation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleRedeem = async (rewardId: string) => {
    setRedeemingId(rewardId);
    setError('');
    try {
      await requestRedemption(rewardId);
      refreshAfterMutation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setRedeemingId(null);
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

  return (
    <div>
      <h1 style={{ marginBottom: '1rem' }}>{dict.dashboard.parentTitle}</h1>
      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
        <button className={`btn ${tab === 'mine' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('mine')}>
          {dict.dashboard.myPointsAndRewards}
        </button>
        <button className={`btn ${tab === 'admin' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('admin')}>
          {dict.dashboard.familyAdmin}
        </button>
      </div>
      {error && (
        <div className="error-banner" style={{ marginBottom: '2rem' }}>
          {error}
        </div>
      )}
      {notice && (
        <div className="glass-panel" style={{ marginBottom: '2rem', padding: '1rem 1.25rem', border: '1px solid var(--success)', color: 'var(--success)', fontWeight: 700 }}>
          {notice}
        </div>
      )}

      <div className="glass-panel minigame-entry-card">
        <div>
          <h2>{dict.dashboard.minigameCardTitle}</h2>
          <p className="text-muted">{dict.dashboard.minigameCardBody}</p>
        </div>
        <Link href="/minigame" className="btn btn-primary">
          {dict.dashboard.minigameCardCta}
        </Link>
      </div>

      {tab === 'mine' && (
        <div>
          <div className="dashboard-hero-grid">
            <BalanceHero balance={currentUser.pointsBalance} />
            <TimePoolCard pool={timePool} />
          </div>

          <PendingMissionApprovals pendingMissions={pendingMissions} onError={setError} />

          {ownPendingRedemptions.length > 0 && (
            <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem', border: '1px solid var(--warning)' }}>
              <h2 style={{ color: 'var(--warning)', marginBottom: '1rem' }}>{dict.dashboard.yourPendingRedemptions}</h2>
              <p className="text-muted">{dict.dashboard.anotherParentMustApprove}</p>
              {ownPendingRedemptions.map((redemption) => (
                <div key={redemption.id} style={{ background: 'var(--panel)', padding: '1rem', borderRadius: '8px', marginTop: '0.75rem' }}>
                  <strong>{redemption.reward.title}</strong> · {redemption.reward.pointsCost} {dict.common.pts}
                </div>
              ))}
            </div>
          )}

          <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem', border: '1px solid var(--secondary)' }}>
            <h2 style={{ marginBottom: '1rem', color: 'var(--secondary)' }}>{dict.dashboard.readyToUse}</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '1rem' }}>
              {readyToUseMine.length === 0 && <p className="text-muted">{dict.dashboard.noUnusedRewards}</p>}
              {readyToUseMine.map((redemption) => (
                <div key={redemption.id} className="glass-panel" style={{ padding: '1.25rem' }}>
                  <h3 style={{ marginBottom: '0.4rem' }}>{redemption.reward.title}</h3>
                  <TimeBonusBadge minutes={redemption.reward.timeMinutes} />
                  <div style={{ color: 'var(--secondary)', fontWeight: 'bold' }}>{dict.dashboard.readyToUse}</div>
                  <div className="text-muted" style={{ fontSize: '0.85rem', marginTop: '0.35rem' }}>
                    {t(dict.dashboard.requestedAt, { datetime: formatDateTime(redemption.timestamp) })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {usedMine.length > 0 && (
            <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem' }}>
              <h2 style={{ marginBottom: '1rem' }}>{dict.dashboard.usedRewards}</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {usedMine.map((redemption) => (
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
            missions={myMissions}
            missionNotes={missionNotes}
            submittingMissionId={submittingMissionId}
            onNoteChange={(missionId, note) => setMissionNotes((current) => ({ ...current, [missionId]: note }))}
            onSubmit={handleSubmitMission}
          />

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '2rem' }}>
            <div>
              <h2 style={{ marginBottom: '1.5rem' }}>{dict.dashboard.rewardsStore}</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem', marginBottom: '3rem' }}>
                {storeRewards.length === 0 && <p className="text-muted">{dict.dashboard.noRewardsYet}</p>}
                {storeRewards.map((reward) => (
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
                      disabled={currentUser.pointsBalance < reward.pointsCost || redeemingId === reward.id}
                      onClick={() => handleRedeem(reward.id)}
                    >
                      {redeemingId === reward.id ? dict.dashboard.requesting : dict.dashboard.redeem}
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h2 style={{ marginBottom: '1.5rem' }}>{dict.dashboard.recentHistory}</h2>
              <MissionHistoryList submissions={myMissionHistory} />
              {pendingOrRejectedMine.length > 0 && (
                <div style={{ marginBottom: '2rem' }}>
                  <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>{dict.dashboard.requests}</h3>
                  {pendingOrRejectedMine.slice(0, 5).map((redemption) => (
                    <div key={redemption.id} className="glass-panel" style={{ padding: '1rem', fontSize: '0.9rem', marginBottom: '0.5rem' }}>
                      <strong>{redemption.reward.title}</strong>
                      <div style={{ marginTop: '0.35rem' }}>
                        <StatusBadge
                          status={redemption.status}
                          label={
                            redemption.status === 'APPROVED'
                              ? dict.dashboard.approved
                              : redemption.status === 'REJECTED'
                                ? dict.dashboard.rejected
                                : dict.dashboard.pending
                          }
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>{dict.dashboard.pointsHeading}</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {myTransactions.length === 0 && <p className="text-muted">{dict.common.noActivityYet}</p>}
                {myTransactions.slice(0, 10).map((tx) => (
                  <div key={tx.id} className="glass-panel" style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between' }}>
                    <div>
                      <div style={{ fontWeight: 'bold' }}>{tx.tag?.name || translateReason(tx.reason) || dict.common.manual}</div>
                      {tx.createdBy && (
                        <div className="text-muted" style={{ fontSize: '0.8rem' }}>{t(dict.common.byName, { name: tx.createdBy.name })}</div>
                      )}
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
      )}

      {tab === 'admin' && (
        <div>
          <PendingMissionApprovals pendingMissions={pendingMissions} onError={setError} />

          {otherPendingRedemptions.length > 0 && (
            <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem', border: '1px solid var(--warning)' }}>
              <h2 style={{ color: 'var(--warning)', marginBottom: '1rem' }}>{dict.dashboard.pendingRedemptions}</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {otherPendingRedemptions.map((redemption) => (
                  <div key={redemption.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--panel)', padding: '1rem', borderRadius: '8px' }}>
                    <div>
                      {t(dict.dashboard.wantsToRedeem, {
                        name: redemption.user.name,
                        title: redemption.reward.title,
                        points: redemption.pointsCost ?? redemption.reward.pointsCost,
                      })}
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button className="btn btn-secondary" onClick={() => handleApprove(redemption.id, true)}>{dict.common.approve}</button>
                      <button className="btn btn-danger" onClick={() => handleApprove(redemption.id, false)}>{dict.common.reject}</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {readyToUseRedemptions.length > 0 && (
            <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem', border: '1px solid var(--secondary)' }}>
              <h2 style={{ color: 'var(--secondary)', marginBottom: '1rem' }}>{dict.dashboard.readyToUseUnfulfilled}</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {readyToUseRedemptions.map((redemption) => (
                  <div key={redemption.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', background: 'var(--panel)', padding: '1rem', borderRadius: '8px', flexWrap: 'wrap' }}>
                    <div>
                      {t(dict.dashboard.canUseReward, { name: redemption.user.name, title: redemption.reward.title })}
                      <TimeBonusBadge minutes={redemption.reward.timeMinutes} />
                      <div className="text-muted" style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>
                        {t(dict.dashboard.requestedAt, { datetime: formatDateTime(redemption.timestamp) })}
                      </div>
                    </div>
                    <button className="btn btn-secondary" onClick={() => handleMarkUsed(redemption.id)}>{dict.dashboard.markAsUsed}</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {redemptionHistory.length > 0 && (
            <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem' }}>
              <h2 style={{ marginBottom: '1rem' }}>{dict.dashboard.redemptionHistory}</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {redemptionHistory.map((redemption) => {
                  const isUsed = Boolean(redemption.usedAt);

                  return (
                    <div key={redemption.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', background: 'var(--panel)', padding: '1rem', borderRadius: '8px', flexWrap: 'wrap' }}>
                      <div>
                        <strong>{redemption.user.name}</strong> · {redemption.reward.title}
                        <div style={{ marginTop: '0.35rem' }}>
                          {redemption.status === 'REJECTED' ? (
                            <StatusBadge status="REJECTED" label={dict.dashboard.rejected} />
                          ) : isUsed ? (
                            <span className="text-muted" style={{ fontWeight: 700 }}>{dict.dashboard.used}</span>
                          ) : (
                            <StatusBadge status="APPROVED" label={dict.dashboard.readyToUse} />
                          )}
                        </div>
                        <div className="text-muted" style={{ fontSize: '0.85rem', marginTop: '0.2rem' }}>
                          {t(dict.dashboard.requestedAt, { datetime: formatDateTime(redemption.timestamp) })}
                          {isUsed && redemption.usedAt ? ` · ${t(dict.dashboard.usedAt, { datetime: formatDateTime(redemption.usedAt) })}` : ''}
                          {isUsed && redemption.usedBy ? t(dict.dashboard.usedBy, { name: redemption.usedBy.name }) : ''}
                        </div>
                      </div>
                      {redemption.status === 'APPROVED' && isUsed && (
                        <button className="btn btn-outline" onClick={() => handleUndoUsed(redemption.id)}>{dict.dashboard.undo}</button>
                      )}
                      {redemption.status === 'APPROVED' && !isUsed && (
                        <button className="btn btn-secondary" onClick={() => handleMarkUsed(redemption.id)}>{dict.dashboard.markAsUsed}</button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '2rem' }}>
            {familyMembers.map((member) => (
              <div key={member.id} className="glass-panel animate-fade-in" style={{ padding: '2rem', textAlign: 'center' }}>
                <h2>{member.name}</h2>
                <div className="text-muted" style={{ marginBottom: '0.5rem' }}>{member.role === 'PARENT' ? dict.common.parent : dict.common.child}</div>
                <div style={{ fontSize: '3rem', fontWeight: 'bold', color: 'var(--primary)', margin: '1rem 0' }}>
                  {member.pointsBalance}
                  <span style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginLeft: '0.5rem' }}>{dict.common.pts}</span>
                </div>
                <button className="btn btn-primary" onClick={() => { setSelectedMember(member); setActionType('ADD'); }}>{dict.dashboard.givePoints}</button>
                <button className="btn btn-danger" style={{ marginLeft: '0.5rem' }} onClick={() => { setSelectedMember(member); setActionType('DEDUCT'); }}>{dict.dashboard.deductPoints}</button>

                <div style={{ marginTop: '2rem', textAlign: 'left' }}>
                  <h3 style={{ fontSize: '1rem', marginBottom: '0.75rem', color: 'var(--text-secondary)', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>{dict.dashboard.recentActivity}</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {transactions.filter((tx) => tx.userId === member.id).slice(0, 5).map((tx) => (
                      <div key={tx.id} style={{ fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between', padding: '0.75rem', background: 'var(--panel)', borderRadius: '6px' }}>
                        <div>
                          <span style={{ fontWeight: 'bold' }}>{tx.tag?.name || translateReason(tx.reason) || dict.common.manual}</span>
                          <div style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', marginTop: '0.2rem' }}>
                            {formatDate(tx.timestamp)} {tx.createdBy && t(dict.common.byNameShort, { name: tx.createdBy.name })}
                          </div>
                        </div>
                        <span className={tx.amount > 0 ? 'status-points-approved' : undefined} style={tx.amount > 0 ? { fontSize: '1rem' } : { color: 'var(--danger)', fontWeight: 'bold', fontSize: '1rem' }}>
                          {tx.amount > 0 ? '+' : ''}{tx.amount}
                        </span>
                      </div>
                    ))}
                    {transactions.filter((tx) => tx.userId === member.id).length === 0 && <span className="text-muted" style={{ fontSize: '0.85rem' }}>{dict.common.noActivityYet}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {selectedMember && (
        <Modal labelledBy="points-dialog-title">
          <div className="modal-header">
            <h2 id="points-dialog-title">
              {actionType === 'ADD'
                ? t(dict.dashboard.givePointsTo, { name: selectedMember.name })
                : t(dict.dashboard.deductPointsFrom, { name: selectedMember.name })}
            </h2>
          </div>
          <form className="modal-form" onSubmit={handlePointsSubmit}>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.dashboard.amount}</label>
                <input
                  type="number"
                  required
                  min="1"
                  max={actionType === 'DEDUCT' ? selectedMember.pointsBalance : undefined}
                  className="input-field"
                  value={amount || ''}
                  onChange={(e) => setAmount(Number(e.target.value))}
                />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.dashboard.reasonTagOptional}</label>
                <select className="input-field" value={selectedTagId} onChange={(e) => setSelectedTagId(e.target.value)}>
                  <option value="">{dict.dashboard.selectExistingTag}</option>
                  {tags.filter((tag) => tag.type === (actionType === 'ADD' ? 'EARN' : 'SPEND')).map((tag) => (
                    <option key={tag.id} value={tag.id}>{tag.name}</option>
                  ))}
                </select>
              </div>

              {!selectedTagId && (
                <div>
                  <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.dashboard.orCreateNewTag}</label>
                  <input type="text" className="input-field" placeholder={dict.dashboard.tagPlaceholder} value={newTagName} onChange={(e) => setNewTagName(e.target.value)} />
                </div>
              )}

              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.dashboard.additionalNotesOptional}</label>
                <input type="text" className="input-field" placeholder={dict.dashboard.extraDetailsPlaceholder} value={reason} onChange={(e) => setReason(e.target.value)} />
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setSelectedMember(null)}>{dict.common.cancel}</button>
              <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={loading}>
                {loading ? dict.common.saving : dict.common.save}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
