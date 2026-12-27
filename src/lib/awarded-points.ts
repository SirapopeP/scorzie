import { MISSION_APPROVED_REASON_PREFIX } from './transaction-reasons';

export const MISSION_APPROVAL_REASON_PREFIX = MISSION_APPROVED_REASON_PREFIX;

export const MISSION_APPROVAL_MATCH_WINDOW_MS = 5000;

export type AwardMatchTransaction = {
  amount: number;
  createdById: string | null;
  timestamp: Date;
};

export type AwardMatchSubmission = {
  status: string;
  awardedPoints: number | null;
  reviewedAt: Date | null;
  reviewedById: string | null;
  mission: { points: number };
};

export function submissionNeedsAwardedPointsLookup(
  submission: Pick<AwardMatchSubmission, 'status' | 'awardedPoints'>,
): boolean {
  return submission.status === 'APPROVED' && submission.awardedPoints == null;
}

export function takeMatchingApprovalTransaction<T extends AwardMatchTransaction>(
  submission: Pick<AwardMatchSubmission, 'reviewedAt' | 'reviewedById'>,
  unusedTransactions: T[],
): T | null {
  const reviewedAtMs = submission.reviewedAt?.getTime() ?? null;
  const matchIndex = unusedTransactions.findIndex((transaction) => {
    if (submission.reviewedById && transaction.createdById !== submission.reviewedById) {
      return false;
    }
    if (reviewedAtMs == null) return false;
    return Math.abs(transaction.timestamp.getTime() - reviewedAtMs) <= MISSION_APPROVAL_MATCH_WINDOW_MS;
  });

  if (matchIndex < 0) return null;

  const [matched] = unusedTransactions.splice(matchIndex, 1);
  return matched ?? null;
}

export function resolveApprovedAwardedPoints(
  submission: AwardMatchSubmission,
  unusedTransactions: AwardMatchTransaction[],
): number | null {
  if (submission.status !== 'APPROVED') {
    return null;
  }
  if (submission.awardedPoints != null) {
    return submission.awardedPoints;
  }

  const matched = takeMatchingApprovalTransaction(submission, unusedTransactions);
  return matched?.amount ?? submission.mission.points;
}

export function applyAwardedPointsResolution<T extends AwardMatchSubmission>(
  submissions: T[],
  approvalTransactions: AwardMatchTransaction[],
): Array<T & { awardedPoints: number | null }> {
  const unusedTransactions = [...approvalTransactions];

  return submissions.map((submission) => ({
    ...submission,
    awardedPoints: resolveApprovedAwardedPoints(submission, unusedTransactions),
  }));
}

export function compareNullableSubmissionsByRecency(
  left: { submittedAt: Date; id: string },
  right: { submittedAt: Date; id: string },
): number {
  const submittedDelta = right.submittedAt.getTime() - left.submittedAt.getTime();
  if (submittedDelta !== 0) return submittedDelta;
  return right.id.localeCompare(left.id);
}
