'use client';

import { useState } from 'react';
import { createReward, toggleRewardActive } from '@/lib/actions';

type Reward = { id: string; title: string; pointsCost: number; isActive: boolean };

export default function RewardsClient({ rewards }: { rewards: Reward[] }) {
  const [title, setTitle] = useState('');
  const [pointsCost, setPointsCost] = useState<number>(10);
  const [loading, setLoading] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || pointsCost <= 0) return;
    setLoading(true);
    await createReward({ title, pointsCost });
    setTitle('');
    setPointsCost(10);
    setLoading(false);
  };

  const handleToggle = async (id: string, current: boolean) => {
    await toggleRewardActive(id, !current);
  };

  return (
    <div>
      <h1 style={{ marginBottom: '2rem' }}>Manage Rewards</h1>

      <div className="glass-panel" style={{ padding: '2rem', marginBottom: '3rem' }}>
        <h2 style={{ marginBottom: '1.5rem' }}>Create New Reward</h2>
        <form onSubmit={handleCreate} style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end' }}>
          <div style={{ flex: 2 }}>
            <label style={{ display: 'block', marginBottom: '0.5rem' }}>Reward Title</label>
            <input required type="text" className="input-field" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. 1 Hour Video Games" />
          </div>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', marginBottom: '0.5rem' }}>Points Cost</label>
            <input required type="number" min="1" className="input-field" value={pointsCost || ''} onChange={e => setPointsCost(Number(e.target.value))} />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Creating...' : '+ Create'}
          </button>
        </form>
      </div>

      <h2>Existing Rewards</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.5rem' }}>
        {rewards.length === 0 && <p className="text-muted">No rewards created yet.</p>}
        {rewards.map(reward => (
          <div key={reward.id} className="glass-panel" style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: reward.isActive ? 1 : 0.6 }}>
            <div>
              <div style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>{reward.title}</div>
              <div style={{ color: 'var(--primary)', fontWeight: 'bold', marginTop: '0.25rem' }}>{reward.pointsCost} pts</div>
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
