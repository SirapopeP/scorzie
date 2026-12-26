'use client';

import { useState } from 'react';
import { createFamilyMember, deleteFamilyMember, updateFamilyMember } from '@/lib/actions';

type Member = {
  id: string;
  name: string;
  role: string;
  hasPin: boolean;
};

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return 'Something went wrong';
}

export default function FamilyClient({ members }: { members: Member[] }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState<'PARENT' | 'CHILD'>('CHILD');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Member | null>(null);
  const [editName, setEditName] = useState('');
  const [editPin, setEditPin] = useState('');
  const [clearPin, setClearPin] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await createFamilyMember({ name, role, pin: pin || undefined });
      setName('');
      setPin('');
      setRole('CHILD');
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setLoading(false);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setLoading(true);
    setError('');
    try {
      await updateFamilyMember({
        userId: editing.id,
        name: editName,
        pin: editPin || undefined,
        clearPin,
      });
      setEditing(null);
      setEditPin('');
      setClearPin(false);
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setLoading(false);
  };

  return (
    <div>
      <h1 style={{ marginBottom: '2rem' }}>Family Members</h1>
      {error && (
        <div style={{ color: 'var(--danger)', padding: '1rem', background: 'rgba(239,68,68,0.1)', borderRadius: '8px', marginBottom: '2rem' }}>
          {error}
        </div>
      )}

      <div className="glass-panel" style={{ padding: '2rem', marginBottom: '3rem' }}>
        <h2 style={{ marginBottom: '1.5rem' }}>Add Family Member</h2>
        <form onSubmit={handleCreate} style={{ display: 'grid', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem' }}>Name</label>
            <input required className="input-field" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Alice" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem' }}>Role</label>
              <select className="input-field" value={role} onChange={(e) => setRole(e.target.value as 'PARENT' | 'CHILD')}>
                <option value="CHILD">Child</option>
                <option value="PARENT">Parent</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem' }}>
                {role === 'PARENT' ? 'PIN (required)' : 'PIN (optional)'}
              </label>
              <input
                type="password"
                required={role === 'PARENT'}
                minLength={role === 'PARENT' || pin ? 4 : undefined}
                className="input-field"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="At least 4 characters"
              />
            </div>
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Saving...' : '+ Add Member'}
          </button>
        </form>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {members.map((member) => (
          <div key={member.id} className="glass-panel" style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>{member.name}</div>
              <div className="text-muted">
                {member.role === 'PARENT' ? 'Parent' : 'Child'} · {member.hasPin ? 'PIN set' : 'No PIN'}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                className="btn btn-outline"
                onClick={() => {
                  setEditing(member);
                  setEditName(member.name);
                  setEditPin('');
                  setClearPin(false);
                }}
              >
                Edit / Reset PIN
              </button>
              <button
                className="btn btn-danger"
                onClick={async () => {
                  if (confirm(`Delete ${member.name}?`)) {
                    try {
                      await deleteFamilyMember(member.id);
                    } catch (err) {
                      setError(getErrorMessage(err));
                    }
                  }
                }}
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div className="modal-overlay">
          <div className="modal-content animate-fade-in">
            <h2>Update {editing.name}</h2>
            <form onSubmit={handleUpdate} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.5rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>Name</label>
                <input required className="input-field" value={editName} onChange={(e) => setEditName(e.target.value)} />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>
                  {editing.role === 'PARENT' ? 'New PIN (leave blank to keep current)' : 'New PIN (optional)'}
                </label>
                <input
                  type="password"
                  className="input-field"
                  value={editPin}
                  onChange={(e) => setEditPin(e.target.value)}
                  placeholder="At least 4 characters"
                  minLength={editPin ? 4 : undefined}
                />
              </div>
              {editing.role === 'CHILD' && editing.hasPin && (
                <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input type="checkbox" checked={clearPin} onChange={(e) => setClearPin(e.target.checked)} />
                  Remove child PIN
                </label>
              )}
              <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setEditing(null)}>Cancel</button>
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
