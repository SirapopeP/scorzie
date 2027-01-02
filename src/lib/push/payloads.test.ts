import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PARENT_APPROVAL_PATH,
  PUSH_BADGE_PATH,
  PUSH_ICON_PATH,
  buildCouponUsedPayload,
  buildMissionApprovedPayload,
  buildMissionSubmittedPayload,
  buildRewardRedeemedPayload,
  buildDollTradeRequestedPayload,
  buildCouponAvailablePayload,
} from './payloads.ts';

describe('push payload building', () => {
  it('builds a Thai approval request with child name, mission title, and approval URL', () => {
    const payload = buildMissionSubmittedPayload('th', {
      childName: 'มะลิ',
      missionTitle: 'เก็บของเล่น',
    });
    assert.equal(payload.title, 'มีภารกิจรออนุมัติ');
    assert.match(payload.body, /มะลิ/);
    assert.match(payload.body, /เก็บของเล่น/);
    assert.equal(payload.url, PARENT_APPROVAL_PATH);
    assert.equal(payload.icon, PUSH_ICON_PATH);
    assert.equal(payload.badge, PUSH_BADGE_PATH);
  });

  it('builds an English approval success payload for the child dashboard', () => {
    const payload = buildMissionApprovedPayload('en', { points: 25, submitterRole: 'CHILD' });
    assert.equal(payload.title, 'Mission approved!');
    assert.equal(payload.body, '+25 points');
    assert.equal(payload.url, '/child');
  });

  it('mentions bonus minutes when a redeemed coupon includes time', () => {
    const payload = buildRewardRedeemedPayload('th', {
      childName: 'ต้นกล้า',
      rewardTitle: 'เล่นเกม',
      timeMinutes: 15,
    });
    assert.match(payload.body, /เล่นเกม/);
    assert.match(payload.body, /\+15 นาที/);
    assert.match(payload.body, /คูปอง/);
  });

  it('omits bonus minutes when a used coupon has no time bonus', () => {
    const payload = buildCouponUsedPayload('en', {
      childName: 'Mali',
      rewardTitle: 'Ice cream',
      timeMinutes: 0,
    });
    assert.equal(payload.body, 'Mali used “Ice cream”');
    assert.equal(payload.url, '/parent');
  });

  it('sends a Thai doll trade request to the recipient profile', () => {
    const payload = buildDollTradeRequestedPayload('th', {
      fromName: 'มะลิ',
      recipientId: 'child-2',
    });
    assert.equal(payload.title, 'มีคำขอแลกตุ๊กตา');
    assert.match(payload.body, /มะลิ/);
    assert.equal(payload.url, '/family/child-2');
  });

  it('sends a new coupon notice to the recipient shop', () => {
    const payload = buildCouponAvailablePayload('th', {
      rewardTitle: 'ไอติม',
      recipientRole: 'CHILD',
    });
    assert.equal(payload.title, 'มีคูปองใหม่ในร้าน');
    assert.match(payload.body, /ไอติม/);
    assert.equal(payload.url, '/child/rewards?tab=wallet');
  });
});
