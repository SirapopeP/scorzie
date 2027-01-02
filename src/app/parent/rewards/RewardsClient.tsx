'use client';

import { Suspense, useMemo, useState } from 'react';
import { approveCouponProposal, createReward, toggleRewardActive, rejectCouponProposal, updateReward } from '@/lib/actions';
import type { CategoryOption } from '@/lib/category-types';
import CategoryBadge from '@/components/CategoryBadge';
import CategorySelect from '@/components/CategorySelect';
import CouponAudienceChip from '@/components/CouponAudienceChip';
import CouponAudiencePicker, {
  type CouponAudienceFamilyMember,
  type CouponAudienceFormValue,
} from '@/components/CouponAudiencePicker';
import CouponProposalBoard, { type ChildCouponProposal } from '@/components/CouponProposalBoard';
import CouponWalletBoard from '@/components/CouponWalletBoard';
import Modal from '@/components/Modal';
import PageTabs from '@/components/PageTabs';
import TimeBonusBadge from '@/components/TimeBonusBadge';
import { usePersistedTab } from '@/components/usePersistedTab';
import { useI18n } from '@/components/I18nProvider';
import { useRefreshAfterMutation } from '@/components/useRefreshAfterMutation';
import {
  canSeeCreatedCouponsTab,
  canSeeProposeCouponsTab,
  COUPONS_TAB_STORAGE_KEY,
  countActiveCreatedCoupons,
  countPendingCouponProposals,
  countReadyWalletCoupons,
  filterCreatedRewards,
  isPendingCouponProposal,
  isRejectedCouponProposal,
  parseCouponsTab,
  type CouponsTab,
} from '@/lib/list-tabs';

type Reward = {
  id: string;
  title: string;
  pointsCost: number;
  timeMinutes: number;
  isActive: boolean;
  categoryId?: string | null;
  proposedById?: string | null;
  createdById?: string | null;
  proposalRejected?: boolean | null;
  createdAt?: Date | string;
  proposedBy?: { name: string } | null;
  createdBy?: { name: string } | null;
  category?: { id: string; slug?: string; name: string; defaultPoints?: number } | null;
  audience?: string | null;
  audienceMembers?: Array<{
    userId: string;
    user?: { id: string; name: string; role?: string; avatarConfig?: string | null } | null;
  }>;
};

type WalletRedemption = {
  id: string;
  status: string;
  timestamp: Date | string;
  usedAt: Date | string | null;
  reward: { title: string; timeMinutes?: number };
};

type RewardForm = {
  title: string;
  pointsCost: number;
  categoryId: string;
  timeMinutes: number;
  audience: CouponAudienceFormValue['audience'];
  audienceMemberIds: string[];
};

const emptyForm: RewardForm = {
  title: '',
  pointsCost: 10,
  categoryId: '',
  timeMinutes: 0,
  audience: 'ALL_CHILDREN',
  audienceMemberIds: [],
};

function audienceFormFromReward(reward: Reward): CouponAudienceFormValue {
  const audience =
    reward.audience === 'ALL_CHILDREN' ||
    reward.audience === 'ALL_PARENTS' ||
    reward.audience === 'SPECIFIC' ||
    reward.audience === 'EVERYONE'
      ? reward.audience
      : 'EVERYONE';
  return {
    audience,
    audienceMemberIds: (reward.audienceMembers ?? []).map((member) => member.userId),
  };
}

function defaultApprovalAudience(reward: Reward): CouponAudienceFormValue {
  if (reward.proposedById) {
    return { audience: 'SPECIFIC', audienceMemberIds: [reward.proposedById] };
  }
  return audienceFormFromReward(reward);
}

const PARENT_COUPON_TABS: CouponsTab[] = ['wallet', 'created'];
const CHILD_COUPON_TABS: CouponsTab[] = ['wallet', 'propose'];

function categoriesForForm(categories: CategoryOption[], reward?: Reward | null) {
  if (!reward?.category) return categories;
  if (categories.some((category) => category.id === reward.category?.id)) return categories;
  return [
    ...categories,
    {
      id: reward.category.id,
      slug: reward.category.slug ?? '',
      name: reward.category.name,
      defaultPoints: reward.category.defaultPoints ?? reward.pointsCost,
      isActive: false,
    },
  ];
}

function CouponsPageContent({
  role,
  currentUserId,
  pointsBalance,
  rewards,
  storeRewards,
  redemptions,
  categories,
  proposals = [],
  familyMembers = [],
}: {
  role: 'PARENT' | 'CHILD';
  currentUserId: string;
  pointsBalance: number;
  rewards: Reward[];
  storeRewards: Reward[];
  redemptions: WalletRedemption[];
  categories: CategoryOption[];
  proposals?: ChildCouponProposal[];
  familyMembers?: CouponAudienceFamilyMember[];
}) {
  const { dict, t, getErrorMessage } = useI18n();
  const refreshAfterMutation = useRefreshAfterMutation();
  const canSeeCreated = canSeeCreatedCouponsTab(role);
  const canSeePropose = canSeeProposeCouponsTab(role);
  const allowedTabs = canSeeCreated
    ? PARENT_COUPON_TABS
    : canSeePropose
      ? CHILD_COUPON_TABS
      : (['wallet'] as CouponsTab[]);
  const [tab, setTab] = usePersistedTab({
    storageKey: COUPONS_TAB_STORAGE_KEY,
    allowed: allowedTabs,
    fallback: 'wallet',
    parse: parseCouponsTab,
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(emptyForm);
  const [editForm, setEditForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [approveAudience, setApproveAudience] = useState<CouponAudienceFormValue>({
    audience: 'SPECIFIC',
    audienceMemberIds: [],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const createdRewards = useMemo(
    () => filterCreatedRewards(rewards, currentUserId, role).filter((reward) => !isPendingCouponProposal(reward)),
    [rewards, currentUserId, role],
  );
  const familyRewards = useMemo(() => {
    if (role !== 'PARENT') return [];
    const createdIds = new Set(createdRewards.map((reward) => reward.id));
    return rewards.filter(
      (reward) =>
        !createdIds.has(reward.id) &&
        !isPendingCouponProposal(reward) &&
        !isRejectedCouponProposal(reward),
    );
  }, [createdRewards, rewards, role]);
  const proposedRewards = rewards.filter((reward) => isPendingCouponProposal(reward));
  const editingReward = rewards.find((reward) => reward.id === editingId) ?? null;
  const approvingReward = rewards.find((reward) => reward.id === approvingId) ?? null;
  const selectedCreateCategory =
    categories.find((category) => category.id === createForm.categoryId) ?? null;
  const editCategories = categoriesForForm(categories, editingReward);
  const selectedEditCategory =
    editCategories.find((category) => category.id === editForm.categoryId) ?? null;
  const showCreated = canSeeCreated && tab === 'created';
  const showPropose = canSeePropose && tab === 'propose';

  const applyCategory = (form: RewardForm, categoryId: string, options: CategoryOption[]): RewardForm => {
    const category = options.find((item) => item.id === categoryId);
    return {
      ...form,
      categoryId,
      pointsCost: category ? category.defaultPoints : form.pointsCost,
    };
  };

  const closeCreate = () => {
    setCreateOpen(false);
    setCreateForm(emptyForm);
    setError('');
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
        timeMinutes: createForm.timeMinutes,
        audience: createForm.audience,
        audienceMemberIds: createForm.audienceMemberIds,
      });
      closeCreate();
      refreshAfterMutation();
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
        timeMinutes: editForm.timeMinutes,
        audience: editForm.audience,
        audienceMemberIds: editForm.audienceMemberIds,
      });
      setEditingId(null);
      setEditForm(emptyForm);
      refreshAfterMutation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setLoading(false);
  };

  const handleToggle = async (id: string, current: boolean) => {
    setError('');
    try {
      await toggleRewardActive(id, !current);
      refreshAfterMutation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm(dict.rewards.rejectProposedConfirm)) {
      setError('');
      try {
        await rejectCouponProposal(id);
        refreshAfterMutation();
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
      timeMinutes: reward.timeMinutes ?? 0,
      ...audienceFormFromReward(reward),
    });
    setError('');
  };

  const startApprove = (reward: Reward) => {
    setApprovingId(reward.id);
    setApproveAudience(defaultApprovalAudience(reward));
    setError('');
  };

  const handleApprove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvingId) return;
    setLoading(true);
    setError('');
    try {
      await approveCouponProposal(approvingId, approveAudience);
      setApprovingId(null);
      refreshAfterMutation();
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setLoading(false);
  };

  return (
    <div>
      <div className="page-toolbar">
        <h1>{dict.rewards.pageTitle}</h1>
        {canSeeCreated && (
          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            {dict.common.addNew}
          </button>
        )}
      </div>

      {error && !createOpen && !editingReward && !approvingReward && (
        <div className="error-banner" style={{ marginBottom: '1.5rem' }}>
          {error}
        </div>
      )}

      {role === 'PARENT' && proposedRewards.length > 0 && (
        <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem', border: '1px solid var(--warning)' }}>
          <h2 style={{ color: 'var(--warning)', marginBottom: '1.5rem' }}>{dict.rewards.proposedByKids}</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {proposedRewards.map((reward) => (
              <div key={reward.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'var(--panel)', padding: '1rem', borderRadius: '8px', gap: '1rem', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>{reward.title}</div>
                    <CategoryBadge category={reward.category} />
                  </div>
                  <div style={{ color: 'var(--primary)', fontWeight: 'bold', marginTop: '0.25rem' }}>
                    {reward.pointsCost} {dict.common.pts}{' '}
                    <TimeBonusBadge minutes={reward.timeMinutes} />{' '}
                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', fontWeight: 'normal' }}>
                      {t(dict.rewards.proposedBy, { name: reward.proposedBy?.name ?? '' })}
                    </span>
                  </div>
                  <div style={{ marginTop: '0.45rem' }}>
                    <CouponAudienceChip audience={reward.audience} members={reward.audienceMembers} />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button className="btn btn-secondary" onClick={() => startApprove(reward)}>{dict.common.approve}</button>
                  <button className="btn btn-danger" onClick={() => handleDelete(reward.id)}>{dict.common.reject}</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {canSeeCreated && (
        <PageTabs
          tabs={[
            { id: 'wallet', label: dict.rewards.tabWallet, count: countReadyWalletCoupons(redemptions) },
            { id: 'created', label: dict.rewards.tabCreated, count: countActiveCreatedCoupons(createdRewards) },
          ]}
          value={tab}
          onChange={setTab}
          ariaLabel={dict.rewards.tabsAria}
        />
      )}

      {canSeePropose && (
        <PageTabs
          tabs={[
            { id: 'wallet', label: dict.rewards.tabWallet, count: countReadyWalletCoupons(redemptions) },
            { id: 'propose', label: dict.rewards.tabPropose, count: countPendingCouponProposals(proposals) },
          ]}
          value={tab}
          onChange={setTab}
          ariaLabel={dict.rewards.tabsAria}
        />
      )}

      {tab === 'wallet' && (
        <CouponWalletBoard
          pointsBalance={pointsBalance}
          redemptions={redemptions}
          storeRewards={storeRewards}
        />
      )}

      {showPropose && <CouponProposalBoard proposals={proposals} categories={categories} />}

      {showCreated && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {createdRewards.length === 0 && <p className="text-muted">{dict.rewards.noneYet}</p>}
          {createdRewards.map((reward) => (
            <div key={reward.id} className="glass-panel coupon-manage-card" style={{ opacity: reward.isActive ? 1 : 0.6 }}>
              <div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <div style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>{reward.title}</div>
                  <CategoryBadge category={reward.category} />
                </div>
                <div style={{ color: 'var(--primary)', fontWeight: 'bold', marginTop: '0.25rem' }}>
                  {reward.pointsCost} {dict.common.pts}
                  <TimeBonusBadge minutes={reward.timeMinutes} />
                  {reward.proposedById && (
                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', fontWeight: 'normal', marginLeft: '0.5rem' }}>
                      {t(dict.rewards.proposedByParen, { name: reward.proposedBy?.name ?? '' })}
                    </span>
                  )}
                </div>
                <div style={{ marginTop: '0.45rem' }}>
                  <CouponAudienceChip audience={reward.audience} members={reward.audienceMembers} />
                </div>
              </div>
              <div className="coupon-manage-card-actions">
                <button className="btn btn-outline" onClick={() => startEdit(reward)}>
                  {dict.common.edit}
                </button>
                <button className={`btn ${reward.isActive ? 'btn-danger' : 'btn-secondary'}`} onClick={() => handleToggle(reward.id, reward.isActive)}>
                  {reward.isActive ? dict.missions.deactivate : dict.missions.activate}
                </button>
              </div>
            </div>
          ))}
          {familyRewards.length > 0 && (
            <section style={{ marginTop: '1.5rem' }}>
              <h2 style={{ marginBottom: '0.5rem' }}>{dict.rewards.familyCouponsTitle}</h2>
              <p className="text-muted" style={{ marginBottom: '1.25rem' }}>
                {dict.rewards.familyCouponsHint}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {familyRewards.map((reward) => (
                  <div key={reward.id} className="glass-panel coupon-manage-card" style={{ opacity: reward.isActive ? 1 : 0.6 }}>
                    <div>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <div style={{ fontSize: '1.25rem', fontWeight: 'bold' }}>{reward.title}</div>
                        <CategoryBadge category={reward.category} />
                      </div>
                      <div style={{ color: 'var(--primary)', fontWeight: 'bold', marginTop: '0.25rem' }}>
                        {reward.pointsCost} {dict.common.pts}
                        <TimeBonusBadge minutes={reward.timeMinutes} />
                        {reward.createdBy?.name && (
                          <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', fontWeight: 'normal', marginLeft: '0.5rem' }}>
                            {t(dict.rewards.createdBy, { name: reward.createdBy.name })}
                          </span>
                        )}
                      </div>
                      <div style={{ marginTop: '0.45rem' }}>
                        <CouponAudienceChip audience={reward.audience} members={reward.audienceMembers} />
                      </div>
                    </div>
                    <div className="coupon-manage-card-actions">
                      <button className="btn btn-outline" onClick={() => startEdit(reward)}>
                        {dict.common.edit}
                      </button>
                      <button className={`btn ${reward.isActive ? 'btn-danger' : 'btn-secondary'}`} onClick={() => handleToggle(reward.id, reward.isActive)}>
                        {reward.isActive ? dict.missions.deactivate : dict.missions.activate}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {createOpen && (
        <Modal labelledBy="create-reward-title" maxWidth="560px">
          <div className="modal-header">
            <h2 id="create-reward-title">{dict.rewards.createNew}</h2>
            {error && (
              <div className="error-banner" style={{ marginTop: '1rem' }}>
                {error}
              </div>
            )}
          </div>
          <form className="modal-form" onSubmit={handleCreate}>
            <div className="modal-body" style={{ display: 'grid', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.rewards.rewardTitle}</label>
                <input required type="text" className="input-field" value={createForm.title} onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })} placeholder={dict.rewards.rewardTitlePlaceholder} />
              </div>
              <CategorySelect
                id="create-reward-category"
                categories={categories}
                value={createForm.categoryId}
                onChange={(categoryId) => setCreateForm(applyCategory(createForm, categoryId, categories))}
              />
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.rewards.pointsCost}</label>
                <input required type="number" min="1" className="input-field" value={createForm.pointsCost || ''} onChange={(e) => setCreateForm({ ...createForm, pointsCost: Number(e.target.value) })} />
                {selectedCreateCategory && (
                  <p className="text-muted" style={{ margin: '0.4rem 0 0', fontSize: '0.85rem' }}>
                    {t(dict.missions.defaultPointsHint, { points: selectedCreateCategory.defaultPoints })}
                  </p>
                )}
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.rewards.timeBonusMinutes}</label>
                <input
                  type="number"
                  min="0"
                  max="1440"
                  className="input-field"
                  value={createForm.timeMinutes}
                  onChange={(e) => setCreateForm({ ...createForm, timeMinutes: Number(e.target.value) })}
                />
                <p className="text-muted" style={{ margin: '0.4rem 0 0', fontSize: '0.85rem' }}>{dict.rewards.timeBonusHint}</p>
              </div>
              <CouponAudiencePicker
                idPrefix="create-reward"
                members={familyMembers}
                value={{ audience: createForm.audience, audienceMemberIds: createForm.audienceMemberIds }}
                onChange={(audience) => setCreateForm({ ...createForm, ...audience })}
              />
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline" style={{ flex: 1 }} onClick={closeCreate}>
                {dict.common.cancel}
              </button>
              <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={loading}>
                {loading ? dict.rewards.creating : dict.rewards.create}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {editingReward && (
        <Modal labelledBy="edit-reward-title" maxWidth="560px">
          <div className="modal-header">
            <h2 id="edit-reward-title">{dict.rewards.editReward}</h2>
            {error && (
              <div className="error-banner" style={{ marginTop: '1rem' }}>
                {error}
              </div>
            )}
          </div>
          <form className="modal-form" onSubmit={handleEdit}>
            <div className="modal-body" style={{ display: 'grid', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.rewards.rewardTitle}</label>
                <input required type="text" className="input-field" value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} />
              </div>
              <CategorySelect
                id="edit-reward-category"
                categories={editCategories}
                value={editForm.categoryId}
                onChange={(categoryId) => setEditForm(applyCategory(editForm, categoryId, editCategories))}
              />
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.rewards.pointsCost}</label>
                <input required type="number" min="1" className="input-field" value={editForm.pointsCost || ''} onChange={(e) => setEditForm({ ...editForm, pointsCost: Number(e.target.value) })} />
                {selectedEditCategory && (
                  <p className="text-muted" style={{ margin: '0.4rem 0 0', fontSize: '0.85rem' }}>
                    {t(dict.missions.defaultPointsHint, { points: selectedEditCategory.defaultPoints })}
                  </p>
                )}
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem' }}>{dict.rewards.timeBonusMinutes}</label>
                <input
                  type="number"
                  min="0"
                  max="1440"
                  className="input-field"
                  value={editForm.timeMinutes}
                  onChange={(e) => setEditForm({ ...editForm, timeMinutes: Number(e.target.value) })}
                />
                <p className="text-muted" style={{ margin: '0.4rem 0 0', fontSize: '0.85rem' }}>{dict.rewards.timeBonusHint}</p>
              </div>
              <CouponAudiencePicker
                idPrefix="edit-reward"
                members={familyMembers}
                value={{ audience: editForm.audience, audienceMemberIds: editForm.audienceMemberIds }}
                onChange={(audience) => setEditForm({ ...editForm, ...audience })}
              />
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-outline"
                style={{ flex: 1 }}
                onClick={() => {
                  setEditingId(null);
                  setEditForm(emptyForm);
                }}
              >
                {dict.common.cancel}
              </button>
              <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={loading}>
                {loading ? dict.common.saving : dict.missions.saveChanges}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {approvingReward && (
        <Modal labelledBy="approve-reward-title" maxWidth="560px">
          <div className="modal-header">
            <h2 id="approve-reward-title">{dict.rewards.approveProposal}</h2>
            <p className="text-muted" style={{ margin: '0.5rem 0 0' }}>
              {dict.rewards.approveProposalHint}
            </p>
            {error && (
              <div className="error-banner" style={{ marginTop: '1rem' }}>
                {error}
              </div>
            )}
          </div>
          <form className="modal-form" onSubmit={handleApprove}>
            <div className="modal-body" style={{ display: 'grid', gap: '1rem' }}>
              <div>
                <strong>{approvingReward.title}</strong>
                <div className="text-muted" style={{ marginTop: '0.35rem' }}>
                  {t(dict.rewards.proposedBy, { name: approvingReward.proposedBy?.name ?? '' })}
                </div>
              </div>
              <CouponAudiencePicker
                idPrefix="approve-reward"
                members={familyMembers}
                value={approveAudience}
                onChange={setApproveAudience}
              />
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-outline"
                style={{ flex: 1 }}
                onClick={() => setApprovingId(null)}
              >
                {dict.common.cancel}
              </button>
              <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={loading}>
                {loading ? dict.common.saving : dict.common.approve}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default function RewardsClient(props: {
  role: 'PARENT' | 'CHILD';
  currentUserId: string;
  pointsBalance: number;
  rewards: Reward[];
  storeRewards: Reward[];
  redemptions: WalletRedemption[];
  categories: CategoryOption[];
  proposals?: ChildCouponProposal[];
  familyMembers?: CouponAudienceFamilyMember[];
}) {
  return (
    <Suspense fallback={null}>
      <CouponsPageContent {...props} />
    </Suspense>
  );
}
