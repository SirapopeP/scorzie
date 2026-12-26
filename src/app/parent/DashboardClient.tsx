'use client';

import { useState } from 'react';
import { addPoints, markRedemptionUsed, reviewMissionSubmission, undoRedemptionUsed, updateRedemptionStatus } from '@/lib/actions';

type User = { id: string; name: string; pointsBalance: number };
type Tag = { id: string; name: string; type: string };
type Redemption = {
  id: string;
  status: string;
  timestamp: Date;
  usedAt: Date | null;
  usedBy?: { name: string } | null;
  reward: { title: string; pointsCost: number };
  child: { name: string };
};

function formatDateTime(value: Date | string) {
  return new Date(value).toLocaleString('en-GB');
}

type PendingMission = {
  id: string;
  childNote: string | null;
  submittedAt: Date;
  child: { name: string };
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

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return 'Something went wrong';
}

export default function DashboardClient({
  childrenUsers,
  tags,
  pendingRedemptions,
  readyToUseRedemptions,
  redemptionHistory,
  pendingMissions,
  transactions,
}: {
  childrenUsers: User[];
  tags: Tag[];
  pendingRedemptions: Redemption[];
  readyToUseRedemptions: Redemption[];
  redemptionHistory: Redemption[];
  pendingMissions: PendingMission[];
  transactions: Transaction[];
}) {
  const [selectedChild, setSelectedChild] = useState<User | null>(null);
  const [amount, setAmount] = useState<number>(0);
  const [actionType, setActionType] = useState<'ADD' | 'DEDUCT'>('ADD');
  const [selectedTagId, setSelectedTagId] = useState<string>('');
  const [newTagName, setNewTagName] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handlePointsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChild || amount <= 0) return;
    setLoading(true);
    setError('');

    const finalAmount = actionType === 'ADD' ? amount : -amount;

    try {
      await addPoints({
        userId: selectedChild.id,
        amount: finalAmount,
        reason,
        tagId: selectedTagId || undefined,
        newTagName: newTagName || undefined,
      });
      setSelectedChild(null);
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

  const handleMissionReview = async (id: string, isApproved: boolean) => {
    setError('');
    try {
      await reviewMissionSubmission(id, isApproved ? 'APPROVED' : 'REJECTED');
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

  return (
    <div>
      <h1 style={{ marginBottom: '2rem' }}>Parent Dashboard</h1>
      {error && (
        <div style={{ color: 'var(--danger)', padding: '1rem', background: 'rgba(239,68,68,0.1)', borderRadius: '8px', marginBottom: '2rem' }}>
          {error}
        </div>
      )}

      {pendingMissions.length > 0 && (
        <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem', border: '1px solid var(--warning)' }}>
          <h2 style={{ color: 'var(--warning)', marginBottom: '1rem' }}>Pending Mission Approvals</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {pendingMissions.map((submission) => (
              <div key={submission.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', background: 'var(--background-start)', padding: '1rem', borderRadius: '8px', flexWrap: 'wrap' }}>
                <div>
                  <strong>{submission.child.name}</strong> submitted <strong>{submission.mission.title}</strong> for {submission.mission.points} points.
                  <div className="text-muted" style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>
                    {submission.mission.frequency === 'DAILY' ? 'Daily' : 'One-time'}
                    {submission.childNote ? ` · Note: ${submission.childNote}` : ''}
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
      )}

      {pendingRedemptions.length > 0 && (
        <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem', border: '1px solid var(--warning)' }}>
          <h2 style={{ color: 'var(--warning)', marginBottom: '1rem' }}>Pending Redemptions</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {pendingRedemptions.map((redemption) => (
              <div key={redemption.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--background-start)', padding: '1rem', borderRadius: '8px' }}>
                <div>
                  <strong>{redemption.child.name}</strong> wants to redeem <strong>{redemption.reward.title}</strong> for {redemption.reward.pointsCost} points.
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
                  <strong>{redemption.child.name}</strong> can use <strong>{redemption.reward.title}</strong>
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
                    <strong>{redemption.child.name}</strong> · {redemption.reward.title}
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

      {childrenUsers.length === 0 && (
        <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem' }}>
          <p className="text-muted" style={{ marginBottom: 0 }}>
            No children yet. Add family members from the Family page to start awarding points.
          </p>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '2rem' }}>
        {childrenUsers.map((child) => (
          <div key={child.id} className="glass-panel animate-fade-in" style={{ padding: '2rem', textAlign: 'center' }}>
            <h2>{child.name}</h2>
            <div style={{ fontSize: '3rem', fontWeight: 'bold', color: 'var(--primary)', margin: '1rem 0' }}>
              {child.pointsBalance}
              <span style={{ fontSize: '1rem', color: 'var(--text-secondary)', marginLeft: '0.5rem' }}>pts</span>
            </div>
            <button className="btn btn-primary" onClick={() => { setSelectedChild(child); setActionType('ADD'); }}>Give Points</button>
            <button className="btn btn-danger" style={{ marginLeft: '0.5rem' }} onClick={() => { setSelectedChild(child); setActionType('DEDUCT'); }}>Deduct Points</button>

            <div style={{ marginTop: '2rem', textAlign: 'left' }}>
              <h3 style={{ fontSize: '1rem', marginBottom: '0.75rem', color: 'var(--text-secondary)', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem' }}>Recent Activity</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {transactions.filter((tx) => tx.userId === child.id).slice(0, 5).map((tx) => (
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
                {transactions.filter((tx) => tx.userId === child.id).length === 0 && <span className="text-muted" style={{ fontSize: '0.85rem' }}>No activity yet.</span>}
              </div>
            </div>
          </div>
        ))}
      </div>

      {selectedChild && (
        <div className="modal-overlay">
          <div className="modal-content animate-fade-in">
            <h2>{actionType === 'ADD' ? 'Give Points to' : 'Deduct Points from'} {selectedChild.name}</h2>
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
                <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setSelectedChild(null)}>Cancel</button>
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
