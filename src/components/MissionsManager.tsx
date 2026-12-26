'use client';

import { useState } from 'react';
import { createMission, deleteMission, toggleMissionActive, updateMission } from '@/lib/actions';

type FamilyMember = { id: string; name: string; role: string };
type Mission = {
  id: string;
  title: string;
  description: string | null;
  points: number;
  frequency: string;
  isActive: boolean;
  assignedUserId: string | null;
  createdById: string | null;
  assignedUser?: { name: string } | null;
  createdBy?: { name: string } | null;
};

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return 'Something went wrong';
}

const emptyForm = {
  title: '',
  description: '',
  points: 10,
  frequency: 'DAILY' as 'ONE_TIME' | 'DAILY',
  assignedUserId: '',
};

export default function MissionsManager({
  missions,
  assignableMembers,
  currentUserId,
  canModerateAll = false,
  heading = 'Manage Missions',
}: {
  missions: Mission[];
  assignableMembers: FamilyMember[];
  currentUserId: string;
  canModerateAll?: boolean;
  heading?: string;
}) {
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const editingMission = missions.find((mission) => mission.id === editingId) ?? null;
  const assignOptions = assignableMembers.filter((member) => {
    if (editingMission?.createdById) return member.id !== editingMission.createdById;
    return member.id !== currentUserId;
  });

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const payload = {
        title: form.title,
        description: form.description,
        points: form.points,
        frequency: form.frequency,
        assignedUserId: form.assignedUserId || null,
      };
      if (editingId) {
        await updateMission({ id: editingId, ...payload });
      } else {
        await createMission(payload);
      }
      resetForm();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setLoading(false);
  };

  const startEdit = (mission: Mission) => {
    setEditingId(mission.id);
    setForm({
      title: mission.title,
      description: mission.description ?? '',
      points: mission.points,
      frequency: mission.frequency === 'ONE_TIME' ? 'ONE_TIME' : 'DAILY',
      assignedUserId: mission.assignedUserId ?? '',
    });
  };

  const canManage = (mission: Mission) => canModerateAll || mission.createdById === currentUserId;

  return (
    <div>
      <h1 style={{ marginBottom: '2rem' }}>{heading}</h1>
      {error && (
        <div style={{ color: 'var(--danger)', padding: '1rem', background: 'rgba(239,68,68,0.1)', borderRadius: '8px', marginBottom: '2rem' }}>
          {error}
        </div>
      )}

      <div className="glass-panel" style={{ padding: '2rem', marginBottom: '3rem' }}>
        <h2 style={{ marginBottom: '1.5rem' }}>{editingId ? 'Edit Mission' : 'Create New Mission'}</h2>
        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem' }}>Title</label>
            <input required className="input-field" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Make your bed" />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem' }}>Description (Optional)</label>
            <input className="input-field" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Extra details for the family" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem' }}>Points</label>
              <input required type="number" min="1" className="input-field" value={form.points || ''} onChange={(e) => setForm({ ...form, points: Number(e.target.value) })} />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem' }}>Frequency</label>
              <select className="input-field" value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value as 'ONE_TIME' | 'DAILY' })}>
                <option value="DAILY">Daily</option>
                <option value="ONE_TIME">One-time</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '0.5rem' }}>Assign to</label>
              <select className="input-field" value={form.assignedUserId} onChange={(e) => setForm({ ...form, assignedUserId: e.target.value })}>
                <option value="">Anyone else in the family</option>
                {assignOptions.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name} ({member.role === 'PARENT' ? 'Parent' : 'Child'})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            {editingId && (
              <button type="button" className="btn btn-outline" onClick={resetForm}>Cancel</button>
            )}
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Saving...' : editingId ? 'Save Changes' : '+ Create Mission'}
            </button>
          </div>
        </form>
      </div>

      <h2>Existing Missions</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.5rem' }}>
        {missions.length === 0 && <p className="text-muted">No missions created yet.</p>}
        {missions.map((mission) => (
          <div key={mission.id} className="glass-panel" style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'center', opacity: mission.isActive ? 1 : 0.65, flexWrap: 'wrap' }}>
            <div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>{mission.title}</div>
                <span className="btn btn-outline" style={{ padding: '0.2rem 0.7rem', fontSize: '0.8rem' }}>
                  {mission.frequency === 'DAILY' ? 'Daily' : 'One-time'}
                </span>
              </div>
              {mission.description && <div className="text-muted" style={{ marginTop: '0.35rem' }}>{mission.description}</div>}
              <div style={{ color: 'var(--primary)', fontWeight: 'bold', marginTop: '0.35rem' }}>
                {mission.points} pts
                <span className="text-muted" style={{ fontWeight: 'normal', marginLeft: '0.5rem' }}>
                  {mission.assignedUser ? `Assigned to ${mission.assignedUser.name}` : 'Open to other family members'}
                </span>
              </div>
              <div className="text-muted" style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>
                Created by {mission.createdBy?.name ?? 'a former family member'}
              </div>
            </div>
            {canManage(mission) && (
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <button className="btn btn-outline" onClick={() => startEdit(mission)}>Edit</button>
                <button className={`btn ${mission.isActive ? 'btn-danger' : 'btn-secondary'}`} onClick={() => toggleMissionActive(mission.id, !mission.isActive)}>
                  {mission.isActive ? 'Deactivate' : 'Activate'}
                </button>
                <button
                  className="btn btn-danger"
                  onClick={async () => {
                    if (confirm('Delete or archive this mission?')) {
                      try {
                        await deleteMission(mission.id);
                      } catch (err) {
                        setError(getErrorMessage(err));
                      }
                    }
                  }}
                >
                  Delete
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
