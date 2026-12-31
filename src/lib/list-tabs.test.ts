import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  canCreateCoupons,
  canCreateMissions,
  canSeeCreatedCouponsTab,
  canSeeCreatedMissionsTab,
  canSeeProposeCouponsTab,
  countActiveCreatedCoupons,
  countActiveCreatedMissions,
  countActiveMyMissions,
  countPendingApprovalsForCreatedMissions,
  countPendingCouponProposals,
  countReadyWalletCoupons,
  couponProposalStatus,
  filterCreatedMissions,
  filterCreatedRewards,
  isActiveCreatedCoupon,
  isActiveCreatedMission,
  isActiveMyMission,
  isPendingCouponProposal,
  isWalletCouponReady,
  resolveCouponsTab,
  resolveMissionsTab,
  sortChildCouponProposals,
} from './list-tabs.ts';

describe('missions tab filtering and active counts', () => {
  it('counts my missions that are still available or waiting for approval', () => {
    const missions = [
      { status: 'AVAILABLE' as const },
      { status: 'PENDING' as const },
      { status: 'COMPLETED' as const },
      { status: 'AVAILABLE' as const },
    ];

    assert.equal(isActiveMyMission('AVAILABLE'), true);
    assert.equal(isActiveMyMission('PENDING'), true);
    assert.equal(isActiveMyMission('COMPLETED'), false);
    assert.equal(countActiveMyMissions(missions), 3);
  });

  it('counts created missions that are switched on and not archived', () => {
    const missions = [
      { isActive: true, isArchived: false },
      { isActive: false, isArchived: false },
      { isActive: true, isArchived: true },
      { isActive: true },
    ];

    assert.equal(isActiveCreatedMission(missions[0]), true);
    assert.equal(isActiveCreatedMission(missions[1]), false);
    assert.equal(isActiveCreatedMission(missions[2]), false);
    assert.equal(countActiveCreatedMissions(missions), 2);
  });

  it('shows only missions created by the current user, plus unowned rows for parents', () => {
    const missions = [
      { id: 'mine', createdById: 'parent-1' },
      { id: 'other-parent', createdById: 'parent-2' },
      { id: 'child', createdById: 'child-1' },
      { id: 'legacy', createdById: null },
    ];

    assert.deepEqual(
      filterCreatedMissions(missions, 'parent-1', 'PARENT').map((mission) => mission.id),
      ['mine', 'legacy'],
    );
    assert.deepEqual(
      filterCreatedMissions(missions, 'child-1', 'CHILD').map((mission) => mission.id),
      ['child'],
    );
  });

  it('keeps the created tab closed when the requested tab is unknown', () => {
    assert.equal(resolveMissionsTab(undefined, true), 'mine');
    assert.equal(resolveMissionsTab('created', true), 'created');
    assert.equal(resolveMissionsTab('created', false), 'mine');
    assert.equal(resolveMissionsTab('nope', true), 'mine');
  });

  it('lets both parents and children create missions and see the created tab', () => {
    assert.equal(canCreateMissions(), true);
    assert.equal(canSeeCreatedMissionsTab(), true);
  });

  it('counts pending approvals that belong to created missions', () => {
    const pending = [
      { missionId: 'm1' },
      { mission: { id: 'm2' } },
      { missionId: 'other' },
    ];
    assert.equal(countPendingApprovalsForCreatedMissions(pending, ['m1', 'm2']), 2);
  });
});

describe('coupons tab filtering and active counts', () => {
  it('counts unused owned coupons in the wallet', () => {
    const redemptions = [
      { status: 'APPROVED', usedAt: null },
      { status: 'PENDING', usedAt: null },
      { status: 'APPROVED', usedAt: '2026-12-01T00:00:00.000Z' },
      { status: 'REJECTED', usedAt: null },
    ];

    assert.equal(isWalletCouponReady(redemptions[0]), true);
    assert.equal(isWalletCouponReady(redemptions[2]), false);
    assert.equal(countReadyWalletCoupons(redemptions), 2);
  });

  it('counts created coupons that are enabled, excluding pending proposals', () => {
    const rewards = [
      { isActive: true, proposedById: null },
      { isActive: false, proposedById: null },
      { isActive: false, proposedById: 'child-1' },
      { isActive: true, proposedById: 'child-1' },
    ];

    assert.equal(isActiveCreatedCoupon(rewards[0]), true);
    assert.equal(isActiveCreatedCoupon(rewards[2]), false);
    assert.equal(isActiveCreatedCoupon(rewards[3]), true);
    assert.equal(countActiveCreatedCoupons(rewards), 2);
  });

  it('treats rejected kid proposals as closed, not waiting for approval', () => {
    const pending = { isActive: false, proposedById: 'child-1', proposalRejected: false };
    const rejected = { isActive: false, proposedById: 'child-1', proposalRejected: true };
    const approved = { isActive: true, proposedById: 'child-1', proposalRejected: false };

    assert.equal(isPendingCouponProposal(pending), true);
    assert.equal(isPendingCouponProposal(rejected), false);
    assert.equal(couponProposalStatus(pending), 'PENDING');
    assert.equal(couponProposalStatus(approved), 'APPROVED');
    assert.equal(couponProposalStatus(rejected), 'REJECTED');
    assert.equal(countPendingCouponProposals([pending, rejected, approved]), 1);
  });

  it('sorts a child proposal list with pending items first', () => {
    const proposals = [
      {
        id: 'approved',
        isActive: true,
        proposedById: 'child-1',
        proposalRejected: false,
        createdAt: '2026-12-30T00:00:00.000Z',
      },
      {
        id: 'rejected',
        isActive: false,
        proposedById: 'child-1',
        proposalRejected: true,
        createdAt: '2026-12-31T00:00:00.000Z',
      },
      {
        id: 'pending-old',
        isActive: false,
        proposedById: 'child-1',
        proposalRejected: false,
        createdAt: '2026-12-28T00:00:00.000Z',
      },
      {
        id: 'pending-new',
        isActive: false,
        proposedById: 'child-1',
        proposalRejected: false,
        createdAt: '2026-12-29T00:00:00.000Z',
      },
    ];

    assert.deepEqual(
      sortChildCouponProposals(proposals).map((proposal) => proposal.id),
      ['pending-new', 'pending-old', 'approved', 'rejected'],
    );
  });

  it('shows created coupons for the current user, kid proposals they made, and unowned catalog rows for parents', () => {
    const rewards = [
      { id: 'parent-created', createdById: 'parent-1', proposedById: null },
      { id: 'other-parent', createdById: 'parent-2', proposedById: null },
      { id: 'kid-proposal', createdById: 'child-1', proposedById: 'child-1' },
      { id: 'legacy', createdById: null, proposedById: null },
      { id: 'legacy-proposal', createdById: null, proposedById: 'child-1' },
    ];

    assert.deepEqual(
      filterCreatedRewards(rewards, 'parent-1', 'PARENT').map((reward) => reward.id),
      ['parent-created', 'legacy'],
    );
    assert.deepEqual(
      filterCreatedRewards(rewards, 'child-1', 'CHILD').map((reward) => reward.id),
      ['kid-proposal', 'legacy-proposal'],
    );
  });

  it('hides the created coupons tab from children because they cannot create shop coupons', () => {
    assert.equal(canCreateCoupons('PARENT'), true);
    assert.equal(canCreateCoupons('CHILD'), false);
    assert.equal(canSeeCreatedCouponsTab('CHILD'), false);
    assert.equal(resolveCouponsTab('created', false), 'wallet');
    assert.equal(resolveCouponsTab('wallet', true), 'wallet');
    assert.equal(resolveCouponsTab('created', true), 'created');
  });

  it('lets children open the propose coupons tab and keeps it hidden from parents', () => {
    assert.equal(canSeeProposeCouponsTab('CHILD'), true);
    assert.equal(canSeeProposeCouponsTab('PARENT'), false);
    assert.equal(resolveCouponsTab('propose', false), 'propose');
    assert.equal(resolveCouponsTab('propose', true), 'wallet');
  });
});
