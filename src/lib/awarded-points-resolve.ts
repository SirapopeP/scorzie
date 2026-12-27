import { prisma } from './prisma';
import {
  MISSION_APPROVAL_REASON_PREFIX,
  applyAwardedPointsResolution,
  compareNullableSubmissionsByRecency,
  submissionNeedsAwardedPointsLookup,
  type AwardMatchSubmission,
  type AwardMatchTransaction,
} from './awarded-points';

type ResolvableSubmission = AwardMatchSubmission & {
  id: string;
  userId: string;
  submittedAt: Date;
};

const approvalTransactionSelect = {
  userId: true,
  amount: true,
  createdById: true,
  timestamp: true,
} as const;

export async function loadApprovalTransactionsByUser(
  userIds: string[],
): Promise<Map<string, AwardMatchTransaction[]>> {
  const transactionsByUser = new Map<string, AwardMatchTransaction[]>();
  if (userIds.length === 0) return transactionsByUser;

  const transactions = await prisma.transaction.findMany({
    where: {
      userId: { in: userIds },
      amount: { gt: 0 },
      reason: { startsWith: MISSION_APPROVAL_REASON_PREFIX },
    },
    orderBy: { timestamp: 'desc' },
    select: approvalTransactionSelect,
  });

  for (const transaction of transactions) {
    const list = transactionsByUser.get(transaction.userId) ?? [];
    list.push(transaction);
    transactionsByUser.set(transaction.userId, list);
  }

  return transactionsByUser;
}

export async function attachAwardedPointsForUser<T extends AwardMatchSubmission>(
  userId: string,
  submissions: T[],
): Promise<Array<T & { awardedPoints: number | null }>> {
  const needsLookup = submissions.some(submissionNeedsAwardedPointsLookup);
  const approvalTransactions = needsLookup
    ? ((await loadApprovalTransactionsByUser([userId])).get(userId) ?? [])
    : [];

  return applyAwardedPointsResolution(submissions, approvalTransactions);
}

export async function resolveAwardedPointsForSubmissions<T extends ResolvableSubmission>(
  submissions: T[],
): Promise<Array<T & { awardedPoints: number | null }>> {
  const userIdsNeedingLookup = [
    ...new Set(
      submissions
        .filter(submissionNeedsAwardedPointsLookup)
        .map((submission) => submission.userId),
    ),
  ];

  if (userIdsNeedingLookup.length === 0) {
    return applyAwardedPointsResolution(submissions, []);
  }

  const [transactionsByUser, legacySubmissions] = await Promise.all([
    loadApprovalTransactionsByUser(userIdsNeedingLookup),
    prisma.missionSubmission.findMany({
      where: {
        userId: { in: userIdsNeedingLookup },
        status: 'APPROVED',
        awardedPoints: null,
      },
      select: {
        id: true,
        userId: true,
        status: true,
        awardedPoints: true,
        reviewedAt: true,
        reviewedById: true,
        submittedAt: true,
        mission: { select: { points: true } },
      },
    }),
  ]);

  const resolvedById = new Map<string, number | null>();
  const legacyByUser = new Map<string, typeof legacySubmissions>();

  for (const submission of legacySubmissions) {
    const list = legacyByUser.get(submission.userId) ?? [];
    list.push(submission);
    legacyByUser.set(submission.userId, list);
  }

  for (const userId of userIdsNeedingLookup) {
    const userLegacy = [...(legacyByUser.get(userId) ?? [])].sort(compareNullableSubmissionsByRecency);
    const resolvedLegacy = applyAwardedPointsResolution(
      userLegacy,
      transactionsByUser.get(userId) ?? [],
    );
    for (const submission of resolvedLegacy) {
      resolvedById.set(submission.id, submission.awardedPoints);
    }
  }

  return submissions.map((submission) => {
    if (submission.status !== 'APPROVED') {
      return { ...submission, awardedPoints: null };
    }
    if (submission.awardedPoints != null) {
      return submission;
    }
    return {
      ...submission,
      awardedPoints: resolvedById.get(submission.id) ?? submission.mission.points,
    };
  });
}
