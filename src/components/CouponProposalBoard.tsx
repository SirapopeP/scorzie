'use client';

import { useMemo, useState } from 'react';
import { proposeReward } from '@/lib/actions';
import type { CategoryOption } from '@/lib/category-types';
import CategoryBadge from '@/components/CategoryBadge';
import CategorySelect from '@/components/CategorySelect';
import Modal from '@/components/Modal';
import StatusBadge from '@/components/StatusBadge';
import { useI18n } from '@/components/I18nProvider';
import { useRefreshAfterMutation } from '@/components/useRefreshAfterMutation';
import {
  couponProposalStatus,
  sortChildCouponProposals,
  type CouponProposalStatus,
} from '@/lib/list-tabs';

export type ChildCouponProposal = {
  id: string;
  title: string;
  pointsCost: number;
  isActive: boolean;
  proposedById?: string | null;
  proposalRejected?: boolean | null;
  createdAt: Date | string;
  category?: { slug?: string; name: string } | null;
};

const emptyForm = {
  title: '',
  pointsCost: 10,
  categoryId: '',
};

function statusLabel(
  status: CouponProposalStatus,
  dict: ReturnType<typeof useI18n>['dict'],
) {
  if (status === 'APPROVED') return dict.rewards.proposalApproved;
  if (status === 'REJECTED') return dict.rewards.proposalRejected;
  return dict.rewards.proposalPending;
}

export default function CouponProposalBoard({
  proposals,
  categories,
}: {
  proposals: ChildCouponProposal[];
  categories: CategoryOption[];
}) {
  const { dict, t, getErrorMessage, formatDateTime } = useI18n();
  const refreshAfterMutation = useRefreshAfterMutation();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const selectedCategory = categories.find((category) => category.id === form.categoryId) ?? null;
  const sortedProposals = useMemo(() => sortChildCouponProposals(proposals), [proposals]);

  const closeModal = () => {
    setOpen(false);
    setForm(emptyForm);
    setError('');
  };

  const handlePropose = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.title || form.pointsCost <= 0) return;
    setLoading(true);
    setError('');
    try {
      await proposeReward({
        title: form.title,
        pointsCost: form.pointsCost,
        categoryId: form.categoryId || null,
      });
      closeModal();
      setNotice(dict.dashboard.rewardProposed);
      refreshAfterMutation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setLoading(false);
  };

  return (
    <div>
      <div className="page-toolbar">
        <h2>{dict.rewards.myProposals}</h2>
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
          {dict.rewards.proposeNew}
        </button>
      </div>

      {notice && (
        <div
          className="glass-panel"
          style={{
            marginBottom: '1.5rem',
            padding: '1rem 1.25rem',
            border: '1px solid var(--success)',
            color: 'var(--success)',
            fontWeight: 700,
          }}
        >
          {notice}
        </div>
      )}

      <div className="coupon-proposal-list">
        {sortedProposals.length === 0 && <p className="text-muted">{dict.rewards.noProposalsYet}</p>}
        {sortedProposals.map((proposal) => {
          const status = couponProposalStatus(proposal) ?? 'PENDING';
          return (
            <article key={proposal.id} className="glass-panel coupon-proposal-card">
              <div className="coupon-proposal-card-main">
                <div className="coupon-proposal-card-title">
                  <strong>{proposal.title}</strong>
                  <CategoryBadge category={proposal.category} />
                </div>
                <div className="coupon-proposal-card-meta">
                  <span>
                    {proposal.pointsCost} {dict.common.pts}
                  </span>
                  <span className="text-muted">
                    {t(dict.rewards.proposedAt, { datetime: formatDateTime(proposal.createdAt) })}
                  </span>
                </div>
              </div>
              <StatusBadge status={status} label={statusLabel(status, dict)} />
            </article>
          );
        })}
      </div>

      {open && (
        <Modal labelledBy="propose-reward-title" maxWidth="560px">
          <div className="modal-header">
            <h2 id="propose-reward-title">{dict.dashboard.wantSomethingElse}</h2>
            <p className="text-muted" style={{ margin: '0.5rem 0 0' }}>
              {dict.dashboard.proposeHint}
            </p>
            {error && (
              <div className="error-banner" style={{ marginTop: '1rem' }}>
                {error}
              </div>
            )}
          </div>
          <form className="modal-form" onSubmit={handlePropose}>
            <div className="modal-body" style={{ display: 'grid', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.dashboard.rewardName}</label>
                <input
                  required
                  type="text"
                  className="input-field"
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
                  placeholder={dict.dashboard.rewardNamePlaceholder}
                />
              </div>
              <CategorySelect
                id="propose-reward-category"
                categories={categories}
                value={form.categoryId}
                onChange={(categoryId) => {
                  const category = categories.find((item) => item.id === categoryId);
                  setForm({
                    ...form,
                    categoryId,
                    pointsCost: category ? category.defaultPoints : form.pointsCost,
                  });
                }}
              />
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.dashboard.pointsCost}</label>
                <input
                  required
                  type="number"
                  min="1"
                  className="input-field"
                  value={form.pointsCost || ''}
                  onChange={(event) => setForm({ ...form, pointsCost: Number(event.target.value) })}
                />
                {selectedCategory && (
                  <p className="text-muted" style={{ margin: '0.4rem 0 0', fontSize: '0.85rem' }}>
                    {t(dict.missions.defaultPointsHint, { points: selectedCategory.defaultPoints })}
                  </p>
                )}
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={closeModal}>
                {dict.common.cancel}
              </button>
              <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={loading}>
                {loading ? dict.dashboard.sending : dict.dashboard.propose}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
