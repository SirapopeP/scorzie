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
import Modal from '@/components/Modal';
import { useI18n } from '@/components/I18nProvider';
import { useRefreshAfterMutation } from '@/components/useRefreshAfterMutation';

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
  category?: { id: string; slug?: string; name: string; defaultPoints?: number } | null;
  round?: number;
  canReopen?: boolean;
  frequencyLocked?: boolean;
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
      slug: mission.category.slug ?? '',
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
  frequencyLocked = false,
  onDirty,
}: {
  form: MissionForm;
  setForm: (form: MissionForm) => void;
  assignOptions: FamilyMember[];
  categories: CategoryOption[];
  categorySelectId: string;
  includeActiveStatus?: boolean;
  frequencyLocked?: boolean;
  onDirty?: () => void;
}) {
  const { dict, t } = useI18n();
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
        <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.missions.title}</label>
        <input
          required
          className="input-field"
          value={form.title}
          onChange={(e) => updateForm({ ...form, title: e.target.value })}
          placeholder={dict.missions.titlePlaceholder}
        />
      </div>
      <div>
        <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.missions.descriptionOptional}</label>
        <input
          className="input-field"
          value={form.description}
          onChange={(e) => updateForm({ ...form, description: e.target.value })}
          placeholder={dict.missions.descriptionPlaceholder}
        />
      </div>
      <CategorySelect
        id={categorySelectId}
        categories={categories}
        value={form.categoryId}
        onChange={handleCategoryChange}
      />
      <div className="mission-form-grid">
        <div>
          <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.missions.points}</label>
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
              {t(dict.missions.defaultPointsHint, { points: selectedCategory.defaultPoints })}
            </p>
          )}
        </div>
        <div>
          <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.missions.frequency}</label>
          <select
            className="input-field"
            value={form.frequency}
            disabled={frequencyLocked}
            onChange={(e) => updateForm({ ...form, frequency: e.target.value as 'ONE_TIME' | 'DAILY' })}
          >
            <option value="DAILY">{dict.common.daily}</option>
            <option value="ONE_TIME">{dict.common.oneTime}</option>
          </select>
          {frequencyLocked && (
            <p className="text-muted" style={{ margin: '0.4rem 0 0', fontSize: '0.85rem' }}>
              {dict.errors.missionFrequencyLocked}
            </p>
          )}
        </div>
        <div>
          <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.missions.assignTo}</label>
          <select
            className="input-field"
            value={form.assignedUserId}
            onChange={(e) => updateForm({ ...form, assignedUserId: e.target.value })}
          >
            <option value="">{dict.missions.anyoneElse}</option>
            {assignOptions.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name} ({member.role === 'PARENT' ? dict.common.parent : dict.common.child})
              </option>
            ))}
          </select>
        </div>
      </div>
      {includeActiveStatus && (
        <div>
          <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.missions.status}</label>
          <select
            className="input-field"
            value={form.isActive ? 'active' : 'inactive'}
            onChange={(e) => updateForm({ ...form, isActive: e.target.value === 'active' })}
          >
            <option value="active">{dict.common.active}</option>
            <option value="inactive">{dict.common.inactive}</option>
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
  createOpen,
  onCreateOpenChange,
  hideList = false,
}: {
  missions: Mission[];
  assignableMembers: FamilyMember[];
  categories: CategoryOption[];
  currentUserId: string;
  canModerateAll?: boolean;
  createOpen: boolean;
  onCreateOpenChange: (open: boolean) => void;
  hideList?: boolean;
}) {
  const { dict, t, getErrorMessage } = useI18n();
  const refreshAfterMutation = useRefreshAfterMutation();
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

  const closeCreate = () => {
    onCreateOpenChange(false);
    setCreateForm(emptyForm);
    setError('');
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
      closeCreate();
      refreshAfterMutation();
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
      refreshAfterMutation();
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
      refreshAfterMutation();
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

  return (
    <div>
      {error && !createOpen && !editingMission && (
        <div className="error-banner" style={{ marginBottom: '1.5rem' }}>
          {error}
        </div>
      )}

      {!hideList && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {missions.length === 0 && <p className="text-muted">{dict.missions.noneYet}</p>}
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
                    {mission.frequency === 'DAILY' ? dict.common.daily : dict.common.oneTime}
                  </span>
                  <CategoryBadge category={mission.category} />
                  {!mission.isActive && (
                    <span className="btn btn-outline" style={{ padding: '0.2rem 0.7rem', fontSize: '0.8rem' }}>
                      {dict.common.inactive}
                    </span>
                  )}
                  {(mission.round ?? 1) > 1 && (
                    <span className="btn btn-outline" style={{ padding: '0.2rem 0.7rem', fontSize: '0.8rem' }}>
                      {t(dict.common.round, { round: mission.round ?? 1 })}
                    </span>
                  )}
                </div>
                {mission.description && (
                  <div className="text-muted" style={{ marginTop: '0.35rem' }}>
                    {mission.description}
                  </div>
                )}
                <div style={{ color: 'var(--primary)', fontWeight: 'bold', marginTop: '0.35rem' }}>
                  {mission.points} {dict.common.pts}
                  <span className="text-muted" style={{ fontWeight: 'normal', marginLeft: '0.5rem' }}>
                    {mission.assignedUser
                      ? t(dict.missions.assignedTo, { name: mission.assignedUser.name })
                      : dict.missions.openToFamily}
                  </span>
                </div>
                <div className="text-muted" style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>
                  {t(dict.missions.createdBy, { name: mission.createdBy?.name ?? dict.missions.formerMember })}
                </div>
              </div>
              {canManage(mission) && (
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button className="btn btn-outline" onClick={() => startEdit(mission)}>
                    {dict.common.edit}
                  </button>
                  {canReopen(mission) && (
                    <button
                      className="btn btn-secondary"
                      onClick={async () => {
                        try {
                          await reopenMission(mission.id);
                          refreshAfterMutation();
                        } catch (err) {
                          setError(getErrorMessage(err));
                        }
                      }}
                    >
                      {dict.missions.reopen}
                    </button>
                  )}
                  <button
                    className={`btn ${mission.isActive ? 'btn-danger' : 'btn-secondary'}`}
                    onClick={async () => {
                      try {
                        await toggleMissionActive(mission.id, !mission.isActive);
                        refreshAfterMutation();
                      } catch (err) {
                        setError(getErrorMessage(err));
                      }
                    }}
                  >
                    {mission.isActive ? dict.missions.deactivate : dict.missions.activate}
                  </button>
                  <button
                    className="btn btn-danger"
                    onClick={async () => {
                      if (confirm(dict.missions.deleteConfirm)) {
                        try {
                          await deleteMission(mission.id);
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
              )}
            </div>
          ))}
        </div>
      )}

      {createOpen && (
        <Modal labelledBy="create-mission-title" maxWidth="560px">
          <div className="modal-header">
            <h2 id="create-mission-title">{dict.missions.createNew}</h2>
            {error && (
              <div className="error-banner" style={{ marginTop: '1rem' }}>
                {error}
              </div>
            )}
          </div>
          <form className="modal-form" onSubmit={handleCreate}>
            <div className="modal-body" style={{ display: 'grid', gap: '1rem' }}>
              <MissionFields
                form={createForm}
                setForm={setCreateForm}
                assignOptions={createAssignOptions}
                categories={categories}
                categorySelectId="create-mission-category"
                onDirty={() => setError('')}
              />
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={closeCreate}>
                {dict.common.cancel}
              </button>
              <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={loading}>
                {loading ? dict.common.saving : dict.missions.createMission}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {editingMission && (
        <Modal labelledBy="edit-mission-title" maxWidth="560px">
          <div className="modal-header">
            <h2 id="edit-mission-title">{dict.missions.editMission}</h2>
            <p className="text-muted" style={{ marginTop: '0.5rem' }}>
              {dict.missions.editHint}
            </p>
            {error && (
              <div className="error-banner" style={{ marginTop: '1rem' }}>
                {error}
              </div>
            )}
          </div>
          <form className="modal-form" onSubmit={isParentEditing ? handleParentEdit : handleOwnEdit}>
            <div className="modal-body" style={{ display: 'grid', gap: '1rem' }}>
              <MissionFields
                form={editForm}
                setForm={setEditForm}
                assignOptions={editAssignOptions}
                categories={editCategories}
                categorySelectId="edit-mission-category"
                includeActiveStatus={isParentEditing}
                frequencyLocked={Boolean(editingMission.frequencyLocked)}
                onDirty={() => setError('')}
              />
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={resetEdit}>
                {dict.common.cancel}
              </button>
              <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={loading}>
                {loading ? dict.common.saving : dict.missions.saveChanges}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
