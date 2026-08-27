'use client';

import { useState } from 'react';
import { requestRedemption, proposeReward } from '@/lib/actions';

type Reward = { id: string; title: string; pointsCost: number; isActive: boolean };
type Transaction = { 
  id: string; 
  amount: number; 
  reason: string | null; 
  tag: { name: string } | null; 
  timestamp: Date;
  createdBy?: { name: string } | null;
};
type Redemption = { id: string; status: string; reward: { title: string } };

export default function ChildDashboardClient({
  childId,
  pointsBalance,
  rewards,
  transactions,
  redemptions
}: {
  childId: string;
  pointsBalance: number;
  rewards: Reward[];
  transactions: Transaction[];
  redemptions: Redemption[];
}) {
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string>('');

  const [proposeTitle, setProposeTitle] = useState('');
  const [proposeCost, setProposeCost] = useState<number>(10);
  const [proposing, setProposing] = useState(false);

  const handleRedeem = async (rewardId: string) => {
    setLoadingId(rewardId);
    setError('');
    try {
      await requestRedemption(childId, rewardId);
    } catch (err: any) {
      setError(err.message);
    }
    setLoadingId(null);
  };

  const handlePropose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proposeTitle || proposeCost <= 0) return;
    setProposing(true);
    await proposeReward({ title: proposeTitle, pointsCost: proposeCost, proposedById: childId });
    setProposeTitle('');
    setProposeCost(10);
    setProposing(false);
    alert("Reward proposed! A parent will review it soon.");
  };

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

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '2rem' }}>
        <div>
          <h2 style={{ marginBottom: '1.5rem' }}>Rewards Store</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem', marginBottom: '3rem' }}>
            {rewards.length === 0 && <p className="text-muted">No rewards available yet.</p>}
            {rewards.map(reward => (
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
            <form onSubmit={handlePropose} style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end' }}>
              <div style={{ flex: 2 }}>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>Reward Name</label>
                <input required type="text" className="input-field" value={proposeTitle} onChange={e => setProposeTitle(e.target.value)} placeholder="e.g. New Toy" />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>Points Cost</label>
                <input required type="number" min="1" className="input-field" value={proposeCost || ''} onChange={e => setProposeCost(Number(e.target.value))} />
              </div>
              <button type="submit" className="btn btn-primary" disabled={proposing}>
                {proposing ? 'Sending...' : 'Propose'}
              </button>
            </form>
          </div>
        </div>

        <div>
          <h2 style={{ marginBottom: '1.5rem' }}>Recent History</h2>
          
          {redemptions.length > 0 && (
            <div style={{ marginBottom: '2rem' }}>
              <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>Requests</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {redemptions.slice(0, 5).map(r => (
                  <div key={r.id} className="glass-panel" style={{ padding: '1rem', fontSize: '0.9rem' }}>
                    <strong>{r.reward.title}</strong>
                    <div style={{ 
                      color: r.status === 'APPROVED' ? 'var(--secondary)' : r.status === 'REJECTED' ? 'var(--danger)' : 'var(--warning)',
                      fontWeight: 'bold',
                      marginTop: '0.25rem'
                    }}>
                      {r.status}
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
              {transactions.slice(0, 10).map(tx => (
                <div key={tx.id} className="glass-panel" style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontWeight: 'bold' }}>{tx.tag?.name || 'Manual'}</div>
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
