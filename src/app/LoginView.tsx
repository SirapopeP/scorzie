'use client';

import { useState } from 'react';
import { loginUser } from '@/lib/auth-actions';
import { createUser } from '@/lib/actions';

type User = {
  id: string;
  name: string;
  role: string;
};

export default function LoginView({ users }: { users: User[] }) {
  const [isCreating, setIsCreating] = useState(users.length === 0);
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<'PARENT' | 'CHILD'>('PARENT');
  const [newPin, setNewPin] = useState('');

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    await createUser({ name: newName, role: newRole, pin: newPin || undefined });
    setNewName('');
    setNewPin('');
    setIsCreating(false);
    setLoading(false);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) return;
    
    setLoading(true);
    setError('');
    try {
      await loginUser(selectedUserId, pin);
    } catch (err: any) {
      if (err.message === 'NEXT_REDIRECT' || err.digest?.startsWith('NEXT_REDIRECT')) {
        throw err;
      }
      setError(err.message);
      setLoading(false);
    }
  };

  if (isCreating) {
    return (
      <div className="glass-panel" style={{ padding: '2rem', maxWidth: '400px', margin: '2rem auto' }}>
        <h2 style={{ textAlign: 'center', marginBottom: '1.5rem', color: 'var(--primary)' }}>Add New User</h2>
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem' }}>Name</label>
            <input 
              required 
              className="input-field" 
              value={newName} 
              onChange={e => setNewName(e.target.value)} 
              placeholder="e.g. Mom, Dad, Alice"
            />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem' }}>Role</label>
            <select 
              className="input-field" 
              value={newRole} 
              onChange={e => setNewRole(e.target.value as 'PARENT' | 'CHILD')}
            >
              <option value="PARENT">Parent</option>
              <option value="CHILD">Child</option>
            </select>
          </div>
          {newRole === 'PARENT' && (
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem' }}>PIN Code (Optional)</label>
              <input 
                type="password" 
                className="input-field" 
                value={newPin} 
                onChange={e => setNewPin(e.target.value)} 
                placeholder="4-digit PIN"
                maxLength={4}
              />
            </div>
          )}
          <button type="submit" className="btn btn-primary" disabled={loading} style={{ marginTop: '1rem' }}>
            {loading ? 'Saving...' : 'Create User'}
          </button>
          
          {users.length > 0 && (
            <button 
              type="button" 
              className="btn btn-outline" 
              onClick={() => setIsCreating(false)}
            >
              Cancel
            </button>
          )}
        </form>
      </div>
    );
  }

  const selectedUser = users.find(u => u.id === selectedUserId);

  return (
    <div className="glass-panel" style={{ padding: '2rem', maxWidth: '500px', margin: '2rem auto' }}>
      <h1 style={{ textAlign: 'center', marginBottom: '2rem', color: 'var(--primary)' }}>KidRewards</h1>
      
      {!selectedUserId ? (
        <div className="animate-fade-in">
          <h3 style={{ textAlign: 'center', marginBottom: '1.5rem' }}>Who is playing?</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '2rem' }}>
            {users.map(user => (
              <button 
                key={user.id}
                className="btn btn-secondary" 
                style={{ 
                  padding: '1.5rem', 
                  flexDirection: 'column', 
                  background: user.role === 'PARENT' ? 'var(--primary)' : 'var(--secondary)' 
                }}
                onClick={() => {
                  if (user.role === 'CHILD') {
                    // Direct login for kids (no PIN)
                    loginUser(user.id);
                  } else {
                    setSelectedUserId(user.id);
                  }
                }}
              >
                <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>
                  {user.role === 'PARENT' ? '👑' : '⭐'}
                </div>
                {user.name}
              </button>
            ))}
          </div>
          <div style={{ textAlign: 'center' }}>
            <button className="btn btn-outline" onClick={() => setIsCreating(true)}>
              + Add User
            </button>
          </div>
        </div>
      ) : (
        <div className="animate-fade-in">
          <h3 style={{ textAlign: 'center', marginBottom: '1.5rem' }}>Welcome, {selectedUser?.name}</h3>
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {error && <div style={{ color: 'var(--danger)', textAlign: 'center', padding: '0.5rem', background: 'rgba(239,68,68,0.1)', borderRadius: '8px' }}>{error}</div>}
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem' }}>Enter PIN</label>
              <input 
                type="password" 
                required 
                className="input-field" 
                value={pin} 
                onChange={e => setPin(e.target.value)} 
                placeholder="****"
                autoFocus
              />
            </div>
            <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
              <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => { setSelectedUserId(null); setPin(''); setError(''); }}>
                Back
              </button>
              <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={loading}>
                {loading ? 'Logging in...' : 'Login'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
