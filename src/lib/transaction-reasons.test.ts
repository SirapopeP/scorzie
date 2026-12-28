import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { en } from './i18n/en.ts';
import { th } from './i18n/th.ts';
import {
  missionApprovedReason,
  redemptionRefundAmount,
  rewardRefundReason,
  rewardRequestedReason,
  translateTransactionReason,
} from './transaction-reasons.ts';

describe('transaction reasons', () => {
  it('builds stable English ledger reasons', () => {
    assert.equal(missionApprovedReason('Brush teeth'), 'Mission approved: Brush teeth');
    assert.equal(rewardRequestedReason('Snack'), 'Requested reward: Snack');
    assert.equal(rewardRefundReason('Snack'), 'Refund for rejected reward: Snack');
  });

  it('translates known ledger reasons for Thai and English', () => {
    assert.equal(
      translateTransactionReason('Mission approved: Brush teeth', en),
      'Mission approved: Brush teeth',
    );
    assert.equal(
      translateTransactionReason('Mission approved: Brush teeth', th),
      'อนุมัติภารกิจ: Brush teeth',
    );
    assert.equal(
      translateTransactionReason('Requested reward: Snack', th),
      'ขอแลกรางวัล: Snack',
    );
    assert.equal(translateTransactionReason('Manual adjustment', th), 'Manual adjustment');
    assert.equal(translateTransactionReason('Claw machine play', en), 'Claw machine play');
    assert.equal(translateTransactionReason('Claw machine play', th), 'เล่นตู้คีบ');
    assert.equal(translateTransactionReason(null, en), null);
  });

  it('refunds the snapshotted redemption cost when the live reward price changed', () => {
    assert.equal(
      redemptionRefundAmount({
        pointsCost: 10,
        reward: { pointsCost: 1000 },
      }),
      10,
    );
    assert.equal(
      redemptionRefundAmount({
        pointsCost: null,
        reward: { pointsCost: 1000 },
      }),
      1000,
    );
  });
});
