import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  defaultAudienceForChildProposal,
  defaultAudienceForParentCreate,
  defaultAudienceForProposalApproval,
  isRewardVisibleToViewer,
  parseRewardAudienceInput,
  rewardAudienceWhereForViewer,
} from './reward-audience.ts';

const parent = { id: 'parent-1', role: 'PARENT' };
const otherParent = { id: 'parent-2', role: 'PARENT' };
const childA = { id: 'child-1', role: 'CHILD' };
const childB = { id: 'child-2', role: 'CHILD' };

describe('coupon audience visibility', () => {
  it('lets everyone see EVERYONE coupons, including migrated legacy rows', () => {
    const reward = { audience: 'EVERYONE' };
    assert.equal(isRewardVisibleToViewer(reward, parent), true);
    assert.equal(isRewardVisibleToViewer(reward, childA), true);
    assert.equal(isRewardVisibleToViewer({ audience: null }, childB), true);
  });

  it('shows ALL_CHILDREN coupons to current and future children only', () => {
    const reward = { audience: 'ALL_CHILDREN' };
    assert.equal(isRewardVisibleToViewer(reward, childA), true);
    assert.equal(isRewardVisibleToViewer(reward, childB), true);
    assert.equal(isRewardVisibleToViewer(reward, parent), false);
  });

  it('shows ALL_PARENTS coupons to parents only', () => {
    const reward = { audience: 'ALL_PARENTS' };
    assert.equal(isRewardVisibleToViewer(reward, parent), true);
    assert.equal(isRewardVisibleToViewer(reward, otherParent), true);
    assert.equal(isRewardVisibleToViewer(reward, childA), false);
  });

  it('shows SPECIFIC coupons only to the selected family members', () => {
    const reward = {
      audience: 'SPECIFIC',
      audienceMembers: [{ userId: 'child-1' }, { userId: 'parent-2' }],
    };
    assert.equal(isRewardVisibleToViewer(reward, childA), true);
    assert.equal(isRewardVisibleToViewer(reward, otherParent), true);
    assert.equal(isRewardVisibleToViewer(reward, childB), false);
    assert.equal(isRewardVisibleToViewer(reward, parent), false);
  });

  it('builds a database filter for the shop viewer', () => {
    assert.deepEqual(rewardAudienceWhereForViewer(childA), {
      OR: [
        { audience: 'EVERYONE' },
        { audience: 'ALL_CHILDREN' },
        { audience: 'SPECIFIC', audienceMembers: { some: { userId: 'child-1' } } },
      ],
    });
    assert.deepEqual(rewardAudienceWhereForViewer(parent).OR?.[1], { audience: 'ALL_PARENTS' });
  });
});

describe('coupon audience defaults and validation', () => {
  it('defaults parent-created coupons to all children', () => {
    assert.equal(defaultAudienceForParentCreate(), 'ALL_CHILDREN');
  });

  it('defaults child proposals and approval to the proposing child', () => {
    assert.deepEqual(defaultAudienceForChildProposal('child-1'), {
      audience: 'SPECIFIC',
      audienceMemberIds: ['child-1'],
    });
    assert.deepEqual(defaultAudienceForProposalApproval('child-1'), {
      audience: 'SPECIFIC',
      audienceMemberIds: ['child-1'],
    });
  });

  it('requires at least one member when the audience is specific people', () => {
    assert.throws(
      () => parseRewardAudienceInput({ audience: 'SPECIFIC', audienceMemberIds: [] }, { audience: 'EVERYONE' }),
      /Pick at least one family member/,
    );
    assert.deepEqual(
      parseRewardAudienceInput(
        { audience: 'SPECIFIC', audienceMemberIds: ['child-1', 'child-1', ' child-2 '] },
        { audience: 'EVERYONE' },
      ),
      { audience: 'SPECIFIC', audienceMemberIds: ['child-1', 'child-2'] },
    );
  });
});
