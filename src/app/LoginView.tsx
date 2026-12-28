'use client';

import { useState } from 'react';
import { createInitialParent, loginUser, setupLegacyParentPin, type LoginProfile } from '@/lib/auth-actions';
import { COLOR_MODE_STORAGE_KEY, THEME_STORAGE_KEY } from '@/lib/theme';
import { useI18n } from '@/components/I18nProvider';
import UserAvatar from '@/components/UserAvatar';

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
  const { dict, t, translateError, getErrorMessage } = useI18n();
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
      setError(dict.login.pinsDoNotMatch);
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
        setError(translateError(result.error));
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
        setError(translateError(result.error));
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
          setError(translateError(result.error));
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
        <h1 style={{ textAlign: 'center', marginBottom: '0.5rem', color: 'var(--primary)' }}>{dict.common.appName}</h1>
        <h2 style={{ textAlign: 'center', marginBottom: '1.5rem' }}>{dict.login.createFirstParent}</h2>
        <p className="text-muted" style={{ textAlign: 'center' }}>
          {dict.login.setupHint}
        </p>
        <form onSubmit={handleSetup} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {error && (
            <div className="error-banner" style={{ textAlign: 'center', padding: '0.5rem' }}>
              {error}
            </div>
          )}
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.login.parentName}</label>
            <input
              required
              className="input-field"
              value={setupName}
              onChange={(e) => setSetupName(e.target.value)}
              placeholder={dict.login.parentNamePlaceholder}
            />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.login.pin}</label>
            <input
              required
              type="password"
              className="input-field"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder={dict.login.pinPlaceholder}
              minLength={4}
            />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.login.confirmPin}</label>
            <input
              required
              type="password"
              className="input-field"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              placeholder={dict.login.confirmPinPlaceholder}
              minLength={4}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading} style={{ marginTop: '1rem' }}>
            {loading ? dict.login.creating : dict.login.createParentAccount}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="glass-panel" style={{ padding: '2rem', maxWidth: '500px', margin: '2rem auto', width: '100%' }}>
      <h1 style={{ textAlign: 'center', marginBottom: '2rem', color: 'var(--primary)' }}>{dict.common.appName}</h1>

      {error && !selectedUserId && (
        <div className="error-banner" style={{ textAlign: 'center', padding: '0.5rem', marginBottom: '1rem' }}>
          {error}
        </div>
      )}

      {!selectedUserId ? (
        <div className="animate-fade-in">
          <h3 style={{ textAlign: 'center', marginBottom: '1.5rem' }}>{dict.login.whoIsPlaying}</h3>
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
                <UserAvatar
                  config={user.avatarConfig}
                  seed={user.id}
                  size={96}
                  title={user.name}
                  className="login-user-avatar"
                />
                {user.name}
              </button>
            ))}
          </div>
          <p className="text-muted" style={{ textAlign: 'center', marginBottom: 0 }}>
            {dict.login.askParentToAdd}
          </p>
        </div>
      ) : (
        <div className="animate-fade-in">
          <h3 style={{ textAlign: 'center', marginBottom: '1.5rem' }}>{t(dict.login.welcome, { name: selectedUser?.name ?? '' })}</h3>
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {error && (
              <div className="error-banner" style={{ textAlign: 'center', padding: '0.5rem' }}>
                {error}
              </div>
            )}
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem' }}>
                {selectedUser?.needsPinSetup ? dict.login.createPinToContinue : dict.login.enterPin}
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
                {dict.common.back}
              </button>
              <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={loading}>
                {loading ? dict.login.loggingIn : selectedUser?.needsPinSetup ? dict.login.savePin : dict.login.login}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
