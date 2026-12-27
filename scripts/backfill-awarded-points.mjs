import { PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';

const MISSION_APPROVAL_REASON_PREFIX = 'Mission approved:';
const MISSION_APPROVAL_MATCH_WINDOW_MS = 5000;

function sqlitePathFromUrl(connectionString) {
  return connectionString.replace(/^file:/, '');
}

function takeMatchingApprovalTransaction(submission, unusedTransactions) {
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

function compareNullableSubmissionsByRecency(left, right) {
  const submittedDelta = right.submittedAt.getTime() - left.submittedAt.getTime();
  if (submittedDelta !== 0) return submittedDelta;
  return right.id.localeCompare(left.id);
}

const connectionString = process.env.DATABASE_URL || 'file:./dev.db';
const adapter = new PrismaBetterSqlite3({ url: sqlitePathFromUrl(connectionString) });
const prisma = new PrismaClient({ adapter });

async function backfillLegacyAwardedPoints() {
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
      reviewedAt: true,
      reviewedById: true,
      submittedAt: true,
    },
  });

  const userIds = [...new Set(legacySubmissions.map((submission) => submission.userId))];
  const transactions = await prisma.transaction.findMany({
    where: {
      userId: { in: userIds },
      amount: { gt: 0 },
      reason: { startsWith: MISSION_APPROVAL_REASON_PREFIX },
    },
    orderBy: { timestamp: 'desc' },
    select: {
      userId: true,
      amount: true,
      createdById: true,
      timestamp: true,
    },
  });

  const transactionsByUser = new Map();
  for (const transaction of transactions) {
    const list = transactionsByUser.get(transaction.userId) ?? [];
    list.push(transaction);
    transactionsByUser.set(transaction.userId, list);
  }

  const submissionsByUser = new Map();
  for (const submission of legacySubmissions) {
    const list = submissionsByUser.get(submission.userId) ?? [];
    list.push(submission);
    submissionsByUser.set(submission.userId, list);
  }

  const updates = [];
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

try {
  const result = await backfillLegacyAwardedPoints();
  if (result.scanned === 0) {
    console.log('Awarded-points backfill: no legacy APPROVED rows with NULL awardedPoints.');
  } else {
    console.log(
      `Awarded-points backfill: updated ${result.updated} of ${result.scanned} legacy APPROVED rows.`,
    );
  }
} finally {
  await prisma.$disconnect();
}
