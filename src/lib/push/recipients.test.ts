import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  selectChildRewardRecipientIds,
  selectCouponAudienceRecipientIds,
  selectCouponUsedRecipientIds,
  selectMissionApprovedRecipientIds,
  selectMissionSubmittedRecipientIds,
} from './recipients.ts';

const family = [
  { id: 'parent-1', role: 'PARENT' },
  { id: 'parent-2', role: 'PARENT' },
  { id: 'child-1', role: 'CHILD' },
  { id: 'child-2', role: 'CHILD' },
];

describe('push recipient selection', () => {
  it('notifies every parent except the actor when a mission is submitted', () => {
    assert.deepEqual(selectMissionSubmittedRecipientIds(family, 'child-1'), ['parent-1', 'parent-2']);
    assert.deepEqual(selectMissionSubmittedRecipientIds(family, 'parent-1'), ['parent-2']);
  });

  it('notifies the submitter after approval and skips the actor', () => {
    assert.deepEqual(selectMissionApprovedRecipientIds('child-1', 'parent-1'), ['child-1']);
    assert.deepEqual(selectMissionApprovedRecipientIds('parent-1', 'parent-1'), []);
  });

  it('notifies parents when a child redeems a coupon', () => {
    assert.deepEqual(selectChildRewardRecipientIds(family, 'child-1', 'CHILD'), [
      'parent-1',
      'parent-2',
    ]);
    assert.deepEqual(selectChildRewardRecipientIds(family, 'parent-1', 'PARENT'), []);
  });

  it('notifies other parents when a child coupon is marked used', () => {
    assert.deepEqual(selectCouponUsedRecipientIds(family, 'parent-1', 'CHILD'), ['parent-2']);
    assert.deepEqual(selectCouponUsedRecipientIds(family, 'parent-1', 'PARENT'), []);
  });

  it('notifies every parent when a child uses their own coupon', () => {
    assert.deepEqual(selectCouponUsedRecipientIds(family, 'child-1', 'CHILD'), ['parent-1', 'parent-2']);
  });

  it('notifies only the coupon audience, excluding the actor', () => {
    assert.deepEqual(
      selectCouponAudienceRecipientIds(family, { audience: 'ALL_CHILDREN' }, 'parent-1'),
      ['child-1', 'child-2'],
    );
    assert.deepEqual(
      selectCouponAudienceRecipientIds(family, { audience: 'ALL_PARENTS' }, 'parent-1'),
      ['parent-2'],
    );
    assert.deepEqual(
      selectCouponAudienceRecipientIds(
        family,
        { audience: 'SPECIFIC', audienceMemberIds: ['child-2', 'parent-1'] },
        'parent-1',
      ),
      ['child-2'],
    );
  });
});
