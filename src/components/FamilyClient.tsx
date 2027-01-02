'use client';

import Link from 'next/link';
import { useState } from 'react';
import { createFamilyMember, deleteFamilyMember, updateFamilyMember } from '@/lib/actions';
import Modal from '@/components/Modal';
import { useI18n } from '@/components/I18nProvider';
import { useRefreshAfterMutation } from '@/components/useRefreshAfterMutation';
import UserAvatar from '@/components/UserAvatar';
import FamilyTimePoolPanel from '@/components/FamilyTimePoolPanel';
import DollTradeBoard from '@/components/DollTradeBoard';
import type { TimePoolView } from '@/lib/time-pool';
import type { DollTradeView } from '@/lib/doll-trade';

type Member = {
  id: string;
  name: string;
  role: string;
  hasPin: boolean;
  bio: string | null;
  avatarConfig: string | null;
  pointsBalance: number;
};

export default function FamilyClient({
  members,
  timePools,
  trades,
  currentUserId,
  canManage,
}: {
  members: Member[];
  timePools: Record<string, TimePoolView>;
  trades: DollTradeView[];
  currentUserId: string;
  canManage: boolean;
}) {
  const { dict, t, getErrorMessage } = useI18n();
  const refreshAfterMutation = useRefreshAfterMutation();
  const [createOpen, setCreateOpen] = useState(false);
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
      setCreateOpen(false);
      refreshAfterMutation();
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
      refreshAfterMutation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setLoading(false);
  };

  return (
    <div>
      <div className="page-toolbar">
        <h1>{dict.family.title}</h1>
        {canManage ? (
          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            {dict.common.addNew}
          </button>
        ) : null}
      </div>

      {!canManage ? <p className="text-muted family-readonly-hint">{dict.family.readOnlyHint}</p> : null}

      {error && !createOpen && !editing ? (
        <div className="error-banner" style={{ marginBottom: '1.5rem' }}>
          {error}
        </div>
      ) : null}

      <DollTradeBoard trades={trades} currentUserId={currentUserId} />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {members.map((member) => (
          <div key={member.id} className="glass-panel family-member-card" style={{ padding: '1.5rem' }}>
            <div className="family-member-main">
              <Link href={`/family/${member.id}`} className="family-member-identity family-member-link">
                <UserAvatar
                  config={member.avatarConfig}
                  seed={member.id}
                  size={48}
                  title={member.name}
                  className="family-member-avatar"
                />
                <div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>{member.name}</div>
                  <div className="text-muted">
                    {member.role === 'PARENT' ? dict.common.parent : dict.common.child}
                    {canManage ? ` · ${member.hasPin ? dict.family.pinSet : dict.family.noPin}` : ''}
                    {` · ${t(dict.family.memberPoints, { count: member.pointsBalance })}`}
                  </div>
                  {member.bio ? <p className="family-member-bio">{member.bio}</p> : null}
                </div>
              </Link>
              {canManage ? (
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <Link href={`/family/${member.id}`} className="btn btn-outline">
                    {dict.family.viewProfile}
                  </Link>
                  <button
                    className="btn btn-outline"
                    onClick={() => {
                      setEditing(member);
                      setEditName(member.name);
                      setEditPin('');
                      setClearPin(false);
                    }}
                  >
                    {dict.family.editResetPin}
                  </button>
                  <button
                    className="btn btn-danger"
                    onClick={async () => {
                      if (confirm(t(dict.family.deleteConfirm, { name: member.name }))) {
                        try {
                          await deleteFamilyMember(member.id);
                          refreshAfterMutation();
                        } catch (err) {
                          setError(getErrorMessage(err));
                        }
                      }
                    }}
                  >
                    {dict.common.delete}
                  </button>
                </div>
              ) : (
                <Link href={`/family/${member.id}`} className="btn btn-outline">
                  {dict.family.viewProfile}
                </Link>
              )}
            </div>
            {canManage && timePools[member.id] ? (
              <FamilyTimePoolPanel memberName={member.name} pool={timePools[member.id]} />
            ) : null}
          </div>
        ))}
      </div>

      {createOpen ? (
        <Modal labelledBy="create-member-title">
          <div className="modal-header">
            <h2 id="create-member-title">{dict.family.addMember}</h2>
          </div>
          <form className="modal-form" onSubmit={handleCreate}>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {error ? <div className="error-banner">{error}</div> : null}
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.family.name}</label>
                <input
                  required
                  className="input-field"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={dict.family.namePlaceholder}
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.family.role}</label>
                <select
                  className="input-field"
                  value={role}
                  onChange={(e) => setRole(e.target.value as 'PARENT' | 'CHILD')}
                >
                  <option value="CHILD">{dict.common.child}</option>
                  <option value="PARENT">{dict.common.parent}</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>
                  {role === 'PARENT' ? dict.family.pinRequired : dict.family.pinOptional}
                </label>
                <input
                  type="password"
                  required={role === 'PARENT'}
                  minLength={role === 'PARENT' || pin ? 4 : undefined}
                  className="input-field"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder={dict.family.pinPlaceholder}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-outline"
                style={{ flex: 1 }}
                onClick={() => {
                  setCreateOpen(false);
                  setError('');
                }}
              >
                {dict.common.cancel}
              </button>
              <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={loading}>
                {loading ? dict.common.saving : dict.family.addMemberButton}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {editing ? (
        <Modal labelledBy="edit-member-title">
          <div className="modal-header">
            <h2 id="edit-member-title">{t(dict.family.updateMember, { name: editing.name })}</h2>
          </div>
          <form className="modal-form" onSubmit={handleUpdate}>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {error ? <div className="error-banner">{error}</div> : null}
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.family.name}</label>
                <input required className="input-field" value={editName} onChange={(e) => setEditName(e.target.value)} />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>
                  {editing.role === 'PARENT' ? dict.family.newPinKeep : dict.family.newPinOptional}
                </label>
                <input
                  type="password"
                  className="input-field"
                  value={editPin}
                  onChange={(e) => setEditPin(e.target.value)}
                  placeholder={dict.family.pinPlaceholder}
                  minLength={editPin ? 4 : undefined}
                />
              </div>
              {editing.role === 'CHILD' && editing.hasPin ? (
                <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input type="checkbox" checked={clearPin} onChange={(e) => setClearPin(e.target.checked)} />
                  {dict.family.removeChildPin}
                </label>
              ) : null}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={() => setEditing(null)}>
                {dict.common.cancel}
              </button>
              <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={loading}>
                {loading ? dict.common.saving : dict.common.save}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
