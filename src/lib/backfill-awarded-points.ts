import { prisma } from './prisma';
import {
  compareNullableSubmissionsByRecency,
  takeMatchingApprovalTransaction,
} from './awarded-points';
import { loadApprovalTransactionsByUser } from './awarded-points-resolve';

export type AwardedPointsBackfillResult = {
  scanned: number;
  updated: number;
};

export async function backfillLegacyAwardedPoints(): Promise<AwardedPointsBackfillResult> {
  const pendingCount = await prisma.missionSubmission.count({
    where: {
      status: 'APPROVED',
      awardedPoints: null,
    },
  });

  if (pendingCount === 0) {
    return { scanned: 0, updated: 0 };
  }

  const legacySubmissions = await prisma.missionSubmission.findMany({
    where: {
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
  });

  const userIds = [...new Set(legacySubmissions.map((submission) => submission.userId))];
  const transactionsByUser = await loadApprovalTransactionsByUser(userIds);
  const submissionsByUser = new Map<string, typeof legacySubmissions>();

  for (const submission of legacySubmissions) {
    const list = submissionsByUser.get(submission.userId) ?? [];
    list.push(submission);
    submissionsByUser.set(submission.userId, list);
  }

  const updates: Array<{ id: string; awardedPoints: number }> = [];

  for (const userId of userIds) {
    const userSubmissions = [...(submissionsByUser.get(userId) ?? [])].sort(
      compareNullableSubmissionsByRecency,
    );
    const unusedTransactions = [...(transactionsByUser.get(userId) ?? [])];

    for (const submission of userSubmissions) {
      const matched = takeMatchingApprovalTransaction(submission, unusedTransactions);
      if (matched) {
        updates.push({ id: submission.id, awardedPoints: matched.amount });
      }
    }
  }

  if (updates.length === 0) {
    return { scanned: legacySubmissions.length, updated: 0 };
  }

  await prisma.$transaction(
    updates.map((update) =>
      prisma.missionSubmission.updateMany({
        where: {
          id: update.id,
          status: 'APPROVED',
          awardedPoints: null,
        },
        data: { awardedPoints: update.awardedPoints },
      }),
    ),
  );

  return { scanned: legacySubmissions.length, updated: updates.length };
}

export async function ensureLegacyAwardedPointsBackfilled(): Promise<void> {
  await backfillLegacyAwardedPoints();
}
