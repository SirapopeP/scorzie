'use client';

import { useState } from 'react';
import {
  addPoints,
  markRedemptionUsed,
  requestRedemption,
  submitMission,
  undoRedemptionUsed,
  updateRedemptionStatus,
} from '@/lib/actions';
import PendingMissionApprovals from '@/components/PendingMissionApprovals';

type User = { id: string; name: string; pointsBalance: number; role?: string };
type Tag = { id: string; name: string; type: string };
type Redemption = {
  id: string;
  status: string;
  timestamp: Date;
  usedAt: Date | null;
  usedBy?: { name: string } | null;
  userId?: string;
  reward: { title: string; pointsCost: number };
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
type Reward = { id: string; title: string; pointsCost: number; isActive: boolean };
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

function formatDateTime(value: Date | string) {
  return new Date(value).toLocaleString('en-GB');
}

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
}) {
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

  const otherPendingRedemptions = pendingRedemptions.filter((redemption) => redemption.user.id !== currentUser.id && redemption.userId !== currentUser.id);
  const ownPendingRedemptions = pendingRedemptions.filter((redemption) => redemption.user.id === currentUser.id || redemption.userId === currentUser.id);
  const dailyMissions = myMissions.filter((mission) => mission.frequency === 'DAILY');
  const oneTimeMissions = myMissions.filter((mission) => mission.frequency === 'ONE_TIME');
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
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setLoading(false);
  };

  const handleApprove = async (id: string, isApproved: boolean) => {
    setError('');
    try {
      await updateRedemptionStatus(id, isApproved ? 'APPROVED' : 'REJECTED');
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleMarkUsed = async (id: string) => {
    setError('');
    try {
      await markRedemptionUsed(id);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleUndoUsed = async (id: string) => {
    setError('');
    try {
      await undoRedemptionUsed(id);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleRedeem = async (rewardId: string) => {
    setRedeemingId(rewardId);
    setError('');
    try {
      await requestRedemption(rewardId);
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
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setSubmittingMissionId(null);
  };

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
    <div>
      <h1 style={{ marginBottom: '1rem' }}>Parent Dashboard</h1>
      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
        <button className={`btn ${tab === 'mine' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('mine')}>
          My Points & Rewards
        </button>
        <button className={`btn ${tab === 'admin' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab('admin')}>
          Family Admin
        </button>
      </div>
      {error && (
        <div style={{ color: 'var(--danger)', padding: '1rem', background: 'rgba(239,68,68,0.1)', borderRadius: '8px', marginBottom: '2rem' }}>
          {error}
        </div>
      )}

      {tab === 'mine' && (
        <div>
          <div className="glass-panel animate-fade-in" style={{ padding: '2rem', textAlign: 'center', marginBottom: '2rem' }}>
            <h2>Your Balance</h2>
            <div style={{ fontSize: '4rem', fontWeight: 'bold', color: 'var(--secondary)', margin: '1rem 0' }}>
              {currentUser.pointsBalance}
              <span style={{ fontSize: '1.5rem', color: 'var(--text-secondary)', marginLeft: '0.5rem' }}>pts</span>
            </div>
          </div>

          <PendingMissionApprovals pendingMissions={pendingMissions} onError={setError} />

          {ownPendingRedemptions.length > 0 && (
            <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem', border: '1px solid var(--warning)' }}>
              <h2 style={{ color: 'var(--warning)', marginBottom: '1rem' }}>Your Pending Redemptions</h2>
              <p className="text-muted">Another parent needs to approve these requests.</p>
              {ownPendingRedemptions.map((redemption) => (
                <div key={redemption.id} style={{ background: 'var(--background-start)', padding: '1rem', borderRadius: '8px', marginTop: '0.75rem' }}>
                  <strong>{redemption.reward.title}</strong> · {redemption.reward.pointsCost} pts
                </div>
              ))}
            </div>
          )}

          <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem', border: '1px solid var(--secondary)' }}>
            <h2 style={{ marginBottom: '1rem', color: 'var(--secondary)' }}>Ready to Use</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '1rem' }}>
              {readyToUseMine.length === 0 && <p className="text-muted">No unused rewards right now.</p>}
              {readyToUseMine.map((redemption) => (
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

          {usedMine.length > 0 && (
            <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem' }}>
              <h2 style={{ marginBottom: '1rem' }}>Used Rewards</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {usedMine.map((redemption) => (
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
                {storeRewards.length === 0 && <p className="text-muted">No rewards available yet.</p>}
                {storeRewards.map((reward) => (
                  <div key={reward.id} className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column' }}>
                    <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>{reward.title}</h3>
                    <div style={{ color: 'var(--primary)', fontWeight: 'bold', marginBottom: '1.5rem' }}>{reward.pointsCost} pts</div>
                    <button
                      className="btn btn-secondary"
                      style={{ marginTop: 'auto' }}
                      disabled={currentUser.pointsBalance < reward.pointsCost || redeemingId === reward.id}
                      onClick={() => handleRedeem(reward.id)}
                    >
                      {redeemingId === reward.id ? 'Requesting...' : 'Redeem'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h2 style={{ marginBottom: '1.5rem' }}>Recent History</h2>
              {myMissionHistory.length > 0 && (
                <div style={{ marginBottom: '2rem' }}>
                  <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>Missions</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {myMissionHistory.slice(0, 8).map((submission) => (
                      <div key={submission.id} className="glass-panel" style={{ padding: '1rem', fontSize: '0.9rem' }}>
                        <strong>{submission.mission.title}</strong>
                        <div style={{
                          color: submission.status === 'APPROVED' ? 'var(--secondary)' : submission.status === 'REJECTED' ? 'var(--danger)' : 'var(--warning)',
                          fontWeight: 'bold',
                          marginTop: '0.25rem',
                        }}>
                          {submission.status}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {pendingOrRejectedMine.length > 0 && (
                <div style={{ marginBottom: '2rem' }}>
                  <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>Requests</h3>
                  {pendingOrRejectedMine.slice(0, 5).map((redemption) => (
                    <div key={redemption.id} className="glass-panel" style={{ padding: '1rem', fontSize: '0.9rem', marginBottom: '0.5rem' }}>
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
              )}
              <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>Points</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {myTransactions.length === 0 && <p className="text-muted">No activity yet.</p>}
                {myTransactions.slice(0, 10).map((tx) => (
                  <div key={tx.id} className="glass-panel" style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between' }}>
                    <div>
                      <div style={{ fontWeight: 'bold' }}>{tx.tag?.name || tx.reason || 'Manual'}</div>
                      {tx.createdBy && (
                        <div className="text-muted" style={{ fontSize: '0.8rem' }}>(By {tx.createdBy.name})</div>
                      )}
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
      )}

      {tab === 'admin' && (
        <div>
          <PendingMissionApprovals pendingMissions={pendingMissions} onError={setError} />

          {otherPendingRedemptions.length > 0 && (
            <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem', border: '1px solid var(--warning)' }}>
              <h2 style={{ color: 'var(--warning)', marginBottom: '1rem' }}>Pending Redemptions</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {otherPendingRedemptions.map((redemption) => (
                  <div key={redemption.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--background-start)', padding: '1rem', borderRadius: '8px' }}>
                    <div>
                      <strong>{redemption.user.name}</strong> wants to redeem <strong>{redemption.reward.title}</strong> for {redemption.reward.pointsCost} points.
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button className="btn btn-secondary" onClick={() => handleApprove(redemption.id, true)}>Approve</button>
                      <button className="btn btn-danger" onClick={() => handleApprove(redemption.id, false)}>Reject</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {readyToUseRedemptions.length > 0 && (
            <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem', border: '1px solid var(--secondary)' }}>
              <h2 style={{ color: 'var(--secondary)', marginBottom: '1rem' }}>Ready to Use / Unfulfilled Rewards</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {readyToUseRedemptions.map((redemption) => (
                  <div key={redemption.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', background: 'var(--background-start)', padding: '1rem', borderRadius: '8px', flexWrap: 'wrap' }}>
                    <div>
                      <strong>{redemption.user.name}</strong> can use <strong>{redemption.reward.title}</strong>
                      <div className="text-muted" style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>
                        Requested {formatDateTime(redemption.timestamp)}
                      </div>
                    </div>
                    <button className="btn btn-secondary" onClick={() => handleMarkUsed(redemption.id)}>Mark as Used</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {redemptionHistory.length > 0 && (
            <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem' }}>
              <h2 style={{ marginBottom: '1rem' }}>Redemption History</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {redemptionHistory.map((redemption) => {
                  const isUsed = Boolean(redemption.usedAt);
                  const badgeLabel = redemption.status === 'REJECTED'
                    ? 'Rejected'
                    : isUsed
                      ? 'Used'
                      : 'Ready to Use';
                  const badgeColor = redemption.status === 'REJECTED'
                    ? 'var(--danger)'
                    : isUsed
                      ? 'var(--text-secondary)'
                      : 'var(--secondary)';

                  return (
                    <div key={redemption.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', background: 'var(--background-start)', padding: '1rem', borderRadius: '8px', flexWrap: 'wrap' }}>
                      <div>
                        <strong>{redemption.user.name}</strong> · {redemption.reward.title}
                        <div style={{ color: badgeColor, fontWeight: 'bold', marginTop: '0.25rem' }}>{badgeLabel}</div>
                        <div className="text-muted" style={{ fontSize: '0.85rem', marginTop: '0.2rem' }}>
                          Requested {formatDateTime(redemption.timestamp)}
                          {isUsed && redemption.usedAt ? ` · Used ${formatDateTime(redemption.usedAt)}` : ''}
                          {isUsed && redemption.usedBy ? ` by ${redemption.usedBy.name}` : ''}
                        </div>
                      </div>
                      {redemption.status === 'APPROVED' && isUsed && (
                        <button className="btn btn-outline" onClick={() => handleUndoUsed(redemption.id)}>Undo</button>
                      )}
                      {redemption.status === 'APPROVED' && !isUsed && (
                        <button className="btn btn-secondary" onClick={() => handleMarkUsed(redemption.id)}>Mark as Used</button>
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
                <div className="text-muted" style={{ marginBottom: '0.5rem' }}>{member.role === 'PARENT' ? 'Parent' : 'Child'}</div>
                <div style={{ fontSize: '3rem', fontWeight: 'bold', color: 'var(--primary)', margin: '1rem 0' }}>
                  {member.pointsBalance}
                  <span style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginLeft: '0.5rem' }}>pts</span>
                </div>
                <button className="btn btn-primary" onClick={() => { setSelectedMember(member); setActionType('ADD'); }}>Give Points</button>
                <button className="btn btn-danger" style={{ marginLeft: '0.5rem' }} onClick={() => { setSelectedMember(member); setActionType('DEDUCT'); }}>Deduct Points</button>

                <div style={{ marginTop: '2rem', textAlign: 'left' }}>
                  <h3 style={{ fontSize: '1rem', marginBottom: '0.75rem', color: 'var(--text-secondary)', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>Recent Activity</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {transactions.filter((tx) => tx.userId === member.id).slice(0, 5).map((tx) => (
                      <div key={tx.id} style={{ fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between', padding: '0.75rem', background: 'var(--background-start)', borderRadius: '6px' }}>
                        <div>
                          <span style={{ fontWeight: 'bold' }}>{tx.tag?.name || tx.reason || 'Manual'}</span>
                          <div style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', marginTop: '0.2rem' }}>
                            {new Date(tx.timestamp).toLocaleDateString('en-GB')} {tx.createdBy && `(by ${tx.createdBy.name})`}
                          </div>
                        </div>
                        <span style={{ color: tx.amount > 0 ? 'var(--secondary)' : 'var(--danger)', fontWeight: 'bold', fontSize: '1rem' }}>
                          {tx.amount > 0 ? '+' : ''}{tx.amount}
                        </span>
                      </div>
                    ))}
                    {transactions.filter((tx) => tx.userId === member.id).length === 0 && <span className="text-muted" style={{ fontSize: '0.85rem' }}>No activity yet.</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {selectedMember && (
        <div className="modal-overlay">
          <div className="modal-content animate-fade-in">
            <h2>{actionType === 'ADD' ? 'Give Points to' : 'Deduct Points from'} {selectedMember.name}</h2>
            <form onSubmit={handlePointsSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.5rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>Amount</label>
                <input type="number" required min="1" className="input-field" value={amount || ''} onChange={(e) => setAmount(Number(e.target.value))} />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>Reason Tag (Optional)</label>
                <select className="input-field" value={selectedTagId} onChange={(e) => setSelectedTagId(e.target.value)}>
                  <option value="">-- Select an existing tag --</option>
                  {tags.filter((tag) => tag.type === (actionType === 'ADD' ? 'EARN' : 'SPEND')).map((tag) => (
                    <option key={tag.id} value={tag.id}>{tag.name}</option>
                  ))}
                </select>
              </div>

              {!selectedTagId && (
                <div>
                  <label style={{ display: 'block', marginBottom: '0.5rem' }}>Or create new Tag</label>
                  <input type="text" className="input-field" placeholder="e.g. Cleaned Room" value={newTagName} onChange={(e) => setNewTagName(e.target.value)} />
                </div>
              )}

              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>Additional Notes (Optional)</label>
                <input type="text" className="input-field" placeholder="Extra details..." value={reason} onChange={(e) => setReason(e.target.value)} />
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setSelectedMember(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={loading}>
                  {loading ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
