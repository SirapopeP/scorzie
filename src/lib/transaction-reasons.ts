import type { Dictionary } from './i18n/en';
import { interpolate } from './i18n/dictionaries';

export const MISSION_APPROVED_REASON_PREFIX = 'Mission approved:';
export const REWARD_REQUESTED_REASON_PREFIX = 'Requested reward:';
export const REWARD_REFUND_REASON_PREFIX = 'Refund for rejected reward:';
export const CLAW_PLAY_REASON = 'Claw machine play';

export function missionApprovedReason(title: string): string {
  return `${MISSION_APPROVED_REASON_PREFIX} ${title}`;
}

export function rewardRequestedReason(title: string): string {
  return `${REWARD_REQUESTED_REASON_PREFIX} ${title}`;
}

export function rewardRefundReason(title: string): string {
  return `${REWARD_REFUND_REASON_PREFIX} ${title}`;
}

function titleFromPrefixedReason(reason: string, prefix: string): string | null {
  if (!reason.startsWith(prefix)) return null;
  return reason.slice(prefix.length).trim();
}

export function translateTransactionReason(
  reason: string | null | undefined,
  dictionary: Dictionary,
): string | null {
  if (!reason) return null;

  const approvedTitle = titleFromPrefixedReason(reason, MISSION_APPROVED_REASON_PREFIX);
  if (approvedTitle != null) {
    return interpolate(dictionary.dashboard.reasonMissionApproved, { title: approvedTitle });
  }

  const requestedTitle = titleFromPrefixedReason(reason, REWARD_REQUESTED_REASON_PREFIX);
  if (requestedTitle != null) {
    return interpolate(dictionary.dashboard.reasonRewardRequested, { title: requestedTitle });
  }

  const refundTitle = titleFromPrefixedReason(reason, REWARD_REFUND_REASON_PREFIX);
  if (refundTitle != null) {
    return interpolate(dictionary.dashboard.reasonRewardRefund, { title: refundTitle });
  }

  if (reason === CLAW_PLAY_REASON) {
    return dictionary.dashboard.reasonClawPlay;
  }

  return reason;
}

export function redemptionRefundAmount(redemption: {
  pointsCost: number | null;
  reward: { pointsCost: number };
}): number {
  return redemption.pointsCost ?? redemption.reward.pointsCost;
}
