'use client';

import { useState } from 'react';
import { createReward, toggleRewardActive, deleteReward, updateReward } from '@/lib/actions';
import type { CategoryOption } from '@/lib/category-types';
import CategoryBadge from '@/components/CategoryBadge';
import CategorySelect from '@/components/CategorySelect';

type Reward = {
  id: string;
  title: string;
  pointsCost: number;
  isActive: boolean;
  categoryId?: string | null;
  proposedById?: string | null;
  proposedBy?: { name: string } | null;
  category?: { id: string; name: string; defaultPoints?: number } | null;
};

type RewardForm = {
  title: string;
  pointsCost: number;
  categoryId: string;
};

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return 'Something went wrong';
}

const emptyForm: RewardForm = {
  title: '',
  pointsCost: 10,
  categoryId: '',
};

function categoriesForForm(categories: CategoryOption[], reward?: Reward | null) {
  if (!reward?.category) return categories;
  if (categories.some((category) => category.id === reward.category?.id)) return categories;
  return [
    ...categories,
    {
      id: reward.category.id,
      name: reward.category.name,
      defaultPoints: reward.category.defaultPoints ?? reward.pointsCost,
      isActive: false,
    },
  ];
}

export default function RewardsClient({
  rewards,
  categories,
}: {
  rewards: Reward[];
  categories: CategoryOption[];
}) {
  const [createForm, setCreateForm] = useState(emptyForm);
  const [editForm, setEditForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const editingReward = rewards.find((reward) => reward.id === editingId) ?? null;
  const selectedCreateCategory =
    categories.find((category) => category.id === createForm.categoryId) ?? null;
  const editCategories = categoriesForForm(categories, editingReward);
  const selectedEditCategory =
    editCategories.find((category) => category.id === editForm.categoryId) ?? null;

  const applyCategory = (form: RewardForm, categoryId: string, options: CategoryOption[]): RewardForm => {
    const category = options.find((item) => item.id === categoryId);
    return {
      ...form,
      categoryId,
      pointsCost: category ? category.defaultPoints : form.pointsCost,
    };
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.title || createForm.pointsCost <= 0) return;
    setLoading(true);
    setError('');
    try {
      await createReward({
        title: createForm.title,
        pointsCost: createForm.pointsCost,
        categoryId: createForm.categoryId || null,
      });
      setCreateForm(emptyForm);
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setLoading(false);
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId || !editForm.title || editForm.pointsCost <= 0) return;
    setLoading(true);
    setError('');
    try {
      await updateReward({
        id: editingId,
        title: editForm.title,
        pointsCost: editForm.pointsCost,
        categoryId: editForm.categoryId || null,
      });
      setEditingId(null);
      setEditForm(emptyForm);
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setLoading(false);
  };

  const handleToggle = async (id: string, current: boolean) => {
    setError('');
    try {
      await toggleRewardActive(id, !current);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to reject and delete this proposed reward?')) {
      setError('');
      try {
        await deleteReward(id);
      } catch (err) {
        setError(getErrorMessage(err));
      }
    }
  };

  const startEdit = (reward: Reward) => {
    setEditingId(reward.id);
    setEditForm({
      title: reward.title,
      pointsCost: reward.pointsCost,
      categoryId: reward.categoryId ?? '',
    });
    setError('');
  };

  const proposedRewards = rewards.filter((reward) => reward.proposedById && !reward.isActive);
  const activeAndPastRewards = rewards.filter((reward) => !reward.proposedById || reward.isActive);

  return (
    <div>
      <h1 style={{ marginBottom: '2rem' }}>Manage Rewards</h1>
      {error && !editingReward && (
        <div className="error-banner" style={{ marginBottom: '2rem' }}>
          {error}
        </div>
      )}

      {proposedRewards.length > 0 && (
        <div className="glass-panel" style={{ padding: '2rem', marginBottom: '3rem', border: '1px solid var(--warning)' }}>
          <h2 style={{ color: 'var(--warning)', marginBottom: '1.5rem' }}>Proposed by Kids</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {proposedRewards.map((reward) => (
              <div key={reward.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--panel)', padding: '1rem', borderRadius: '8px', gap: '1rem', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>{reward.title}</div>
                    <CategoryBadge name={reward.category?.name} />
                  </div>
                  <div style={{ color: 'var(--primary)', fontWeight: 'bold', marginTop: '0.25rem' }}>
                    {reward.pointsCost} pts <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', fontWeight: 'normal' }}>— Proposed by {reward.proposedBy?.name}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button className="btn btn-secondary" onClick={() => handleToggle(reward.id, false)}>Approve</button>
                  <button className="btn btn-danger" onClick={() => handleDelete(reward.id)}>Reject</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="glass-panel" style={{ padding: '2rem', marginBottom: '3rem' }}>
        <h2 style={{ marginBottom: '1.5rem' }}>Create New Reward</h2>
        <form onSubmit={handleCreate} style={{ display: 'grid', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem' }}>Reward Title</label>
            <input required type="text" className="input-field" value={createForm.title} onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })} placeholder="e.g. 1 Hour Video Games" />
          </div>
          <CategorySelect
            id="create-reward-category"
            categories={categories}
            value={createForm.categoryId}
            onChange={(categoryId) => setCreateForm(applyCategory(createForm, categoryId, categories))}
          />
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem' }}>Points Cost</label>
            <input required type="number" min="1" className="input-field" value={createForm.pointsCost || ''} onChange={(e) => setCreateForm({ ...createForm, pointsCost: Number(e.target.value) })} />
            {selectedCreateCategory && (
              <p className="text-muted" style={{ margin: '0.4rem 0 0', fontSize: '0.85rem' }}>
                Default: {selectedCreateCategory.defaultPoints} pts — you can adjust
              </p>
            )}
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading} style={{ justifySelf: 'start' }}>
            {loading ? 'Creating...' : '+ Create'}
          </button>
        </form>
      </div>

      <h2>Existing Rewards</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.5rem' }}>
        {activeAndPastRewards.length === 0 && <p className="text-muted">No rewards created yet.</p>}
        {activeAndPastRewards.map((reward) => (
          <div key={reward.id} className="glass-panel" style={{ padding: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: reward.isActive ? 1 : 0.6, gap: '1rem', flexWrap: 'wrap' }}>
            <div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>{reward.title}</div>
                <CategoryBadge name={reward.category?.name} />
              </div>
              <div style={{ color: 'var(--primary)', fontWeight: 'bold', marginTop: '0.25rem' }}>
                {reward.pointsCost} pts
                {reward.proposedById && <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', fontWeight: 'normal', marginLeft: '0.5rem' }}>(Proposed by {reward.proposedBy?.name})</span>}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button className="btn btn-outline" onClick={() => startEdit(reward)}>
                Edit
              </button>
              <button className={`btn ${reward.isActive ? 'btn-danger' : 'btn-secondary'}`} onClick={() => handleToggle(reward.id, reward.isActive)}>
                {reward.isActive ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {editingReward && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="edit-reward-title">
          <div className="modal-content animate-fade-in" style={{ maxWidth: '560px' }}>
            <h2 id="edit-reward-title">Edit Reward</h2>
            {error && (
              <div className="error-banner" style={{ marginTop: '1rem' }}>
                {error}
              </div>
            )}
            <form onSubmit={handleEdit} style={{ display: 'grid', gap: '1rem', marginTop: '1.5rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>Reward Title</label>
                <input required type="text" className="input-field" value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} />
              </div>
              <CategorySelect
                id="edit-reward-category"
                categories={editCategories}
                value={editForm.categoryId}
                onChange={(categoryId) => setEditForm(applyCategory(editForm, categoryId, editCategories))}
              />
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>Points Cost</label>
                <input required type="number" min="1" className="input-field" value={editForm.pointsCost || ''} onChange={(e) => setEditForm({ ...editForm, pointsCost: Number(e.target.value) })} />
                {selectedEditCategory && (
                  <p className="text-muted" style={{ margin: '0.4rem 0 0', fontSize: '0.85rem' }}>
                    Default: {selectedEditCategory.defaultPoints} pts — you can adjust
                  </p>
                )}
              </div>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ flex: 1 }}
                  onClick={() => {
                    setEditingId(null);
                    setEditForm(emptyForm);
                  }}
                >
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
