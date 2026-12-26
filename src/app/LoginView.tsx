'use client';

import { useState } from 'react';
import { createInitialParent, loginUser, setupLegacyParentPin, type LoginProfile } from '@/lib/auth-actions';
import { COLOR_MODE_STORAGE_KEY, THEME_STORAGE_KEY } from '@/lib/theme';

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return 'Something went wrong';
}

function isRedirectError(error: unknown) {
  if (typeof error !== 'object' || error === null) return false;
  const digest = 'digest' in error ? String(error.digest) : '';
  const message = error instanceof Error ? error.message : '';
  return message === 'NEXT_REDIRECT' || digest.startsWith('NEXT_REDIRECT');
}

export default function LoginView({
  users,
  needsSetup,
}: {
  users: LoginProfile[];
  needsSetup: boolean;
}) {
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [setupName, setSetupName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const selectedUser = users.find((user) => user.id === selectedUserId);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (pin !== confirmPin) {
      setError('PINs do not match');
      return;
    }
    setLoading(true);
    try {
      const result = await createInitialParent({
        name: setupName,
        pin,
        theme: window.localStorage.getItem(THEME_STORAGE_KEY) ?? undefined,
        colorMode: window.localStorage.getItem(COLOR_MODE_STORAGE_KEY) ?? undefined,
      });
      if (result?.error) {
        setError(result.error);
        setLoading(false);
      }
    } catch (err) {
      if (isRedirectError(err)) throw err;
      setError(getErrorMessage(err));
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) return;

    setLoading(true);
    setError('');
    try {
      const result = selectedUser?.needsPinSetup
        ? await setupLegacyParentPin(selectedUserId, pin)
        : await loginUser(selectedUserId, pin);
      if (result?.error) {
        setError(result.error);
        setLoading(false);
      }
    } catch (err) {
      if (isRedirectError(err)) throw err;
      setError(getErrorMessage(err));
      setLoading(false);
    }
  };

  const handleSelectUser = async (user: LoginProfile) => {
    setError('');
    if (user.role === 'CHILD' && !user.hasPin) {
      setLoading(true);
      try {
        const result = await loginUser(user.id);
        if (result?.error) {
          setError(result.error);
          setLoading(false);
        }
      } catch (err) {
        if (isRedirectError(err)) throw err;
        setError(getErrorMessage(err));
        setLoading(false);
      }
      return;
    }

    setSelectedUserId(user.id);
    setPin('');
    setConfirmPin('');
  };

  if (needsSetup) {
    return (
      <div className="glass-panel" style={{ padding: '2rem', maxWidth: '420px', margin: '2rem auto', width: '100%' }}>
        <h1 style={{ textAlign: 'center', marginBottom: '0.5rem', color: 'var(--primary)' }}>KidRewards</h1>
        <h2 style={{ textAlign: 'center', marginBottom: '1.5rem' }}>Create the first parent account</h2>
        <p className="text-muted" style={{ textAlign: 'center' }}>
          This one-time setup creates the family owner. After that, only a signed-in parent can add family members.
        </p>
        <form onSubmit={handleSetup} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {error && (
            <div className="error-banner" style={{ textAlign: 'center', padding: '0.5rem' }}>
              {error}
            </div>
          )}
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem' }}>Parent name</label>
            <input
              required
              className="input-field"
              value={setupName}
              onChange={(e) => setSetupName(e.target.value)}
              placeholder="e.g. Mom or Dad"
            />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem' }}>PIN</label>
            <input
              required
              type="password"
              className="input-field"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="At least 4 characters"
              minLength={4}
            />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem' }}>Confirm PIN</label>
            <input
              required
              type="password"
              className="input-field"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              placeholder="Re-enter PIN"
              minLength={4}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading} style={{ marginTop: '1rem' }}>
            {loading ? 'Creating...' : 'Create Parent Account'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="glass-panel" style={{ padding: '2rem', maxWidth: '500px', margin: '2rem auto', width: '100%' }}>
      <h1 style={{ textAlign: 'center', marginBottom: '2rem', color: 'var(--primary)' }}>KidRewards</h1>

      {error && !selectedUserId && (
        <div className="error-banner" style={{ textAlign: 'center', padding: '0.5rem', marginBottom: '1rem' }}>
          {error}
        </div>
      )}

      {!selectedUserId ? (
        <div className="animate-fade-in">
          <h3 style={{ textAlign: 'center', marginBottom: '1.5rem' }}>Who is playing?</h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '2rem' }}>
            {users.map((user) => (
              <button
                key={user.id}
                className="btn btn-secondary"
                disabled={loading}
                style={{
                  padding: '1.5rem',
                  flexDirection: 'column',
                  background: user.role === 'PARENT' ? 'var(--primary)' : 'var(--secondary)',
                }}
                onClick={() => handleSelectUser(user)}
              >
                <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>
                  {user.role === 'PARENT' ? '👑' : '⭐'}
                </div>
                {user.name}
              </button>
            ))}
          </div>
          <p className="text-muted" style={{ textAlign: 'center', marginBottom: 0 }}>
            Ask a parent to add family members from the Parent dashboard.
          </p>
        </div>
      ) : (
        <div className="animate-fade-in">
          <h3 style={{ textAlign: 'center', marginBottom: '1.5rem' }}>Welcome, {selectedUser?.name}</h3>
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {error && (
              <div className="error-banner" style={{ textAlign: 'center', padding: '0.5rem' }}>
                {error}
              </div>
            )}
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem' }}>
                {selectedUser?.needsPinSetup ? 'Create a PIN to continue' : 'Enter PIN'}
              </label>
              <input
                type="password"
                required
                className="input-field"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="****"
                autoFocus
                minLength={selectedUser?.needsPinSetup ? 4 : undefined}
              />
            </div>
            <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
              <button
                type="button"
                className="btn btn-outline"
                style={{ flex: 1 }}
                onClick={() => {
                  setSelectedUserId(null);
                  setPin('');
                  setError('');
                }}
              >
                Back
              </button>
              <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={loading}>
                {loading ? 'Logging in...' : selectedUser?.needsPinSetup ? 'Save PIN' : 'Login'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
