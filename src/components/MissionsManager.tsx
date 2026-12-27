'use client';

import { useState } from 'react';
import {
  createMission,
  deleteMission,
  reopenMission,
  toggleMissionActive,
  updateMission,
  updateOwnMission,
} from '@/lib/actions';
import type { CategoryOption } from '@/lib/category-types';
import CategoryBadge from '@/components/CategoryBadge';
import CategorySelect from '@/components/CategorySelect';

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
  categoryId: string | null;
  assignedUser?: { name: string } | null;
  createdBy?: { name: string } | null;
  category?: { id: string; name: string; defaultPoints?: number } | null;
  round?: number;
  canReopen?: boolean;
};

type MissionForm = {
  title: string;
  description: string;
  points: number;
  frequency: 'ONE_TIME' | 'DAILY';
  assignedUserId: string;
  categoryId: string;
  isActive: boolean;
};

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return 'Something went wrong';
}

const emptyForm: MissionForm = {
  title: '',
  description: '',
  points: 10,
  frequency: 'DAILY',
  assignedUserId: '',
  categoryId: '',
  isActive: true,
};

function missionToForm(mission: Mission): MissionForm {
  return {
    title: mission.title,
    description: mission.description ?? '',
    points: mission.points,
    frequency: mission.frequency === 'ONE_TIME' ? 'ONE_TIME' : 'DAILY',
    assignedUserId: mission.assignedUserId ?? '',
    categoryId: mission.categoryId ?? '',
    isActive: mission.isActive,
  };
}

function categoriesForForm(categories: CategoryOption[], mission?: Mission | null) {
  if (!mission?.category) return categories;
  if (categories.some((category) => category.id === mission.category?.id)) return categories;
  return [
    ...categories,
    {
      id: mission.category.id,
      name: mission.category.name,
      defaultPoints: mission.category.defaultPoints ?? mission.points,
      isActive: false,
    },
  ];
}

function MissionFields({
  form,
  setForm,
  assignOptions,
  categories,
  categorySelectId,
  includeActiveStatus = false,
  onDirty,
}: {
  form: MissionForm;
  setForm: (form: MissionForm) => void;
  assignOptions: FamilyMember[];
  categories: CategoryOption[];
  categorySelectId: string;
  includeActiveStatus?: boolean;
  onDirty?: () => void;
}) {
  const updateForm = (next: MissionForm) => {
    onDirty?.();
    setForm(next);
  };
  const selectedCategory = categories.find((category) => category.id === form.categoryId) ?? null;

  const handleCategoryChange = (categoryId: string) => {
    const category = categories.find((item) => item.id === categoryId);
    updateForm({
      ...form,
      categoryId,
      points: category ? category.defaultPoints : form.points,
    });
  };

  return (
    <>
      <div>
        <label style={{ display: 'block', marginBottom: '0.5rem' }}>Title</label>
        <input
          required
          className="input-field"
          value={form.title}
          onChange={(e) => updateForm({ ...form, title: e.target.value })}
          placeholder="e.g. Make your bed"
        />
      </div>
      <div>
        <label style={{ display: 'block', marginBottom: '0.5rem' }}>Description (Optional)</label>
        <input
          className="input-field"
          value={form.description}
          onChange={(e) => updateForm({ ...form, description: e.target.value })}
          placeholder="Extra details for the family"
        />
      </div>
      <CategorySelect
        id={categorySelectId}
        categories={categories}
        value={form.categoryId}
        onChange={handleCategoryChange}
      />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem' }}>
        <div>
          <label style={{ display: 'block', marginBottom: '0.5rem' }}>Points</label>
          <input
            required
            type="number"
            min="1"
            step="1"
            className="input-field"
            value={form.points || ''}
            onChange={(e) => updateForm({ ...form, points: Number(e.target.value) })}
          />
          {selectedCategory && (
            <p className="text-muted" style={{ margin: '0.4rem 0 0', fontSize: '0.85rem' }}>
              Default: {selectedCategory.defaultPoints} pts — you can adjust
            </p>
          )}
        </div>
        <div>
          <label style={{ display: 'block', marginBottom: '0.5rem' }}>Frequency</label>
          <select
            className="input-field"
            value={form.frequency}
            onChange={(e) => updateForm({ ...form, frequency: e.target.value as 'ONE_TIME' | 'DAILY' })}
          >
            <option value="DAILY">Daily</option>
            <option value="ONE_TIME">One-time</option>
          </select>
        </div>
        <div>
          <label style={{ display: 'block', marginBottom: '0.5rem' }}>Assign to</label>
          <select
            className="input-field"
            value={form.assignedUserId}
            onChange={(e) => updateForm({ ...form, assignedUserId: e.target.value })}
          >
            <option value="">Anyone else in the family</option>
            {assignOptions.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name} ({member.role === 'PARENT' ? 'Parent' : 'Child'})
              </option>
            ))}
          </select>
        </div>
      </div>
      {includeActiveStatus && (
        <div>
          <label style={{ display: 'block', marginBottom: '0.5rem' }}>Status</label>
          <select
            className="input-field"
            value={form.isActive ? 'active' : 'inactive'}
            onChange={(e) => updateForm({ ...form, isActive: e.target.value === 'active' })}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      )}
    </>
  );
}

export default function MissionsManager({
  missions,
  assignableMembers,
  categories,
  currentUserId,
  canModerateAll = false,
  heading = 'Manage Missions',
}: {
  missions: Mission[];
  assignableMembers: FamilyMember[];
  categories: CategoryOption[];
  currentUserId: string;
  canModerateAll?: boolean;
  heading?: string;
}) {
  const [createForm, setCreateForm] = useState(emptyForm);
  const [editForm, setEditForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const editingMission = missions.find((mission) => mission.id === editingId) ?? null;
  const createAssignOptions = assignableMembers.filter((member) => member.id !== currentUserId);
  const editAssignOptions = assignableMembers.filter((member) => {
    if (editingMission?.createdById) return member.id !== editingMission.createdById;
    return member.id !== currentUserId;
  });
  const editCategories = categoriesForForm(categories, editingMission);

  const resetEdit = () => {
    setEditForm(emptyForm);
    setEditingId(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await createMission({
        title: createForm.title,
        description: createForm.description,
        points: createForm.points,
        frequency: createForm.frequency,
        assignedUserId: createForm.assignedUserId || null,
        categoryId: createForm.categoryId || null,
      });
      setCreateForm(emptyForm);
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setLoading(false);
  };

  const handleOwnEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    setLoading(true);
    setError('');
    try {
      await updateOwnMission({
        id: editingId,
        title: editForm.title,
        description: editForm.description,
        points: editForm.points,
        frequency: editForm.frequency,
        assignedUserId: editForm.assignedUserId || null,
        categoryId: editForm.categoryId || null,
      });
      resetEdit();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setLoading(false);
  };

  const handleParentEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    setLoading(true);
    setError('');
    try {
      await updateMission({
        id: editingId,
        title: editForm.title,
        description: editForm.description,
        points: editForm.points,
        frequency: editForm.frequency,
        assignedUserId: editForm.assignedUserId || null,
        categoryId: editForm.categoryId || null,
        isActive: editForm.isActive,
      });
      resetEdit();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setLoading(false);
  };

  const startEdit = (mission: Mission) => {
    setEditingId(mission.id);
    setEditForm(missionToForm(mission));
    setError('');
  };

  const canManage = (mission: Mission) => canModerateAll || mission.createdById === currentUserId;
  const canReopen = (mission: Mission) =>
    Boolean(mission.canReopen) && mission.createdById === currentUserId;
  const isParentEditing = canModerateAll && Boolean(editingMission);
  const isCreatorEditing = !canModerateAll && Boolean(editingId);

  return (
    <div>
      <h1 style={{ marginBottom: '2rem' }}>{heading}</h1>
      {error && !isParentEditing && (
        <div className="error-banner" style={{ marginBottom: '2rem' }}>
          {error}
        </div>
      )}

      <div className="glass-panel" style={{ padding: '2rem', marginBottom: '3rem' }}>
        <h2 style={{ marginBottom: '1.5rem' }}>{isCreatorEditing ? 'Edit Mission' : 'Create New Mission'}</h2>
        <form onSubmit={isCreatorEditing ? handleOwnEdit : handleCreate} style={{ display: 'grid', gap: '1rem' }}>
          <MissionFields
            form={isCreatorEditing ? editForm : createForm}
            setForm={isCreatorEditing ? setEditForm : setCreateForm}
            assignOptions={isCreatorEditing ? editAssignOptions : createAssignOptions}
            categories={isCreatorEditing ? editCategories : categories}
            categorySelectId={isCreatorEditing ? 'edit-mission-category' : 'create-mission-category'}
            onDirty={() => setError('')}
          />
          <div style={{ display: 'flex', gap: '1rem' }}>
            {isCreatorEditing && (
              <button type="button" className="btn btn-outline" onClick={resetEdit}>
                Cancel
              </button>
            )}
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Saving...' : isCreatorEditing ? 'Save Changes' : '+ Create Mission'}
            </button>
          </div>
        </form>
      </div>

      <h2>Existing Missions</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.5rem' }}>
        {missions.length === 0 && <p className="text-muted">No missions created yet.</p>}
        {missions.map((mission) => (
          <div
            key={mission.id}
            className="glass-panel"
            style={{
              padding: '1.5rem',
              display: 'flex',
              justifyContent: 'space-between',
              gap: '1rem',
              alignItems: 'center',
              opacity: mission.isActive ? 1 : 0.65,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>{mission.title}</div>
                <span className="btn btn-outline" style={{ padding: '0.2rem 0.7rem', fontSize: '0.8rem' }}>
                  {mission.frequency === 'DAILY' ? 'Daily' : 'One-time'}
                </span>
                <CategoryBadge name={mission.category?.name} />
                {!mission.isActive && (
                  <span className="btn btn-outline" style={{ padding: '0.2rem 0.7rem', fontSize: '0.8rem' }}>
                    Inactive
                  </span>
                )}
                {(mission.round ?? 1) > 1 && (
                  <span className="btn btn-outline" style={{ padding: '0.2rem 0.7rem', fontSize: '0.8rem' }}>
                    Round {mission.round}
                  </span>
                )}
              </div>
              {mission.description && (
                <div className="text-muted" style={{ marginTop: '0.35rem' }}>
                  {mission.description}
                </div>
              )}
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
                <button className="btn btn-outline" onClick={() => startEdit(mission)}>
                  Edit
                </button>
                {canReopen(mission) && (
                  <button
                    className="btn btn-secondary"
                    onClick={async () => {
                      try {
                        await reopenMission(mission.id);
                      } catch (err) {
                        setError(getErrorMessage(err));
                      }
                    }}
                  >
                    Re-open
                  </button>
                )}
                <button
                  className={`btn ${mission.isActive ? 'btn-danger' : 'btn-secondary'}`}
                  onClick={() => toggleMissionActive(mission.id, !mission.isActive)}
                >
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

      {isParentEditing && editingMission && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="edit-mission-title">
          <div className="modal-content animate-fade-in" style={{ maxWidth: '560px' }}>
            <h2 id="edit-mission-title">Edit Mission</h2>
            <p className="text-muted" style={{ marginTop: '0.5rem' }}>
              Update the mission details. Approved points and past submissions stay unchanged.
            </p>
            {error && (
              <div className="error-banner" style={{ marginTop: '1rem' }}>
                {error}
              </div>
            )}
            <form onSubmit={handleParentEdit} style={{ display: 'grid', gap: '1rem', marginTop: '1.5rem' }}>
              <MissionFields
                form={editForm}
                setForm={setEditForm}
                assignOptions={editAssignOptions}
                categories={editCategories}
                categorySelectId="parent-edit-mission-category"
                includeActiveStatus
                onDirty={() => setError('')}
              />
              <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={resetEdit}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={loading}>
                  {loading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
