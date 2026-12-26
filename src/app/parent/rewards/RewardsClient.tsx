'use client';

import { useState } from 'react';
import { createReward, toggleRewardActive, deleteReward } from '@/lib/actions';

type Reward = {
  id: string;
  title: string;
  pointsCost: number;
  isActive: boolean;
  proposedById?: string | null;
  proposedBy?: { name: string } | null;
};

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return 'Something went wrong';
}

export default function RewardsClient({ rewards }: { rewards: Reward[] }) {
  const [title, setTitle] = useState('');
  const [pointsCost, setPointsCost] = useState<number>(10);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || pointsCost <= 0) return;
    setLoading(true);
    setError('');
    try {
      await createReward({ title, pointsCost });
      setTitle('');
      setPointsCost(10);
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setLoading(false);
  };

  const handleToggle = async (id: string, current: boolean) => {
    setError('');
    try {
      await toggleRewardActive(id, !current);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to reject and delete this proposed reward?')) {
      setError('');
      try {
        await deleteReward(id);
      } catch (err) {
        setError(getErrorMessage(err));
      }
    }
  };

  const proposedRewards = rewards.filter((reward) => reward.proposedById && !reward.isActive);
  const activeAndPastRewards = rewards.filter((reward) => !reward.proposedById || reward.isActive);

  return (
    <div>
      <h1 style={{ marginBottom: '2rem' }}>Manage Rewards</h1>
      {error && (
        <div style={{ color: 'var(--danger)', padding: '1rem', background: 'rgba(239,68,68,0.1)', borderRadius: '8px', marginBottom: '2rem' }}>
          {error}
        </div>
      )}

      {proposedRewards.length > 0 && (
        <div className="glass-panel" style={{ padding: '2rem', marginBottom: '3rem', border: '1px solid var(--warning)' }}>
          <h2 style={{ color: 'var(--warning)', marginBottom: '1.5rem' }}>Proposed by Kids</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {proposedRewards.map((reward) => (
              <div key={reward.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--background-start)', padding: '1rem', borderRadius: '8px' }}>
                <div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>{reward.title}</div>
                  <div style={{ color: 'var(--primary)', fontWeight: 'bold', marginTop: '0.25rem' }}>
                    {reward.pointsCost} pts <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', fontWeight: 'normal' }}>— Proposed by {reward.proposedBy?.name}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button className="btn btn-secondary" onClick={() => handleToggle(reward.id, false)}>Approve</button>
                  <button className="btn btn-danger" onClick={() => handleDelete(reward.id)}>Reject</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="glass-panel" style={{ padding: '2rem', marginBottom: '3rem' }}>
        <h2 style={{ marginBottom: '1.5rem' }}>Create New Reward</h2>
        <form onSubmit={handleCreate} style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div style={{ flex: 2, minWidth: '200px' }}>
            <label style={{ display: 'block', marginBottom: '0.5rem' }}>Reward Title</label>
            <input required type="text" className="input-field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. 1 Hour Video Games" />
          </div>
          <div style={{ flex: 1, minWidth: '120px' }}>
            <label style={{ display: 'block', marginBottom: '0.5rem' }}>Points Cost</label>
            <input required type="number" min="1" className="input-field" value={pointsCost || ''} onChange={(e) => setPointsCost(Number(e.target.value))} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Creating...' : '+ Create'}
          </button>
        </form>
      </div>

      <h2>Existing Rewards</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.5rem' }}>
        {activeAndPastRewards.length === 0 && <p className="text-muted">No rewards created yet.</p>}
        {activeAndPastRewards.map((reward) => (
          <div key={reward.id} className="glass-panel" style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: reward.isActive ? 1 : 0.6 }}>
            <div>
              <div style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>{reward.title}</div>
              <div style={{ color: 'var(--primary)', fontWeight: 'bold', marginTop: '0.25rem' }}>
                {reward.pointsCost} pts
                {reward.proposedById && <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', fontWeight: 'normal', marginLeft: '0.5rem' }}>(Proposed by {reward.proposedBy?.name})</span>}
              </div>
            </div>
            <div>
              <button className={`btn ${reward.isActive ? 'btn-danger' : 'btn-secondary'}`} onClick={() => handleToggle(reward.id, reward.isActive)}>
                {reward.isActive ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
