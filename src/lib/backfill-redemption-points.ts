import { prisma } from './prisma';
import { REWARD_REQUESTED_REASON_PREFIX } from './transaction-reasons';

const MATCH_WINDOW_MS = 5000;

export type RedemptionPointsBackfillResult = {
  scanned: number;
  updated: number;
};

export async function backfillLegacyRedemptionPoints(): Promise<RedemptionPointsBackfillResult> {
  const pendingCount = await prisma.redemption.count({
    where: { pointsCost: null },
  });

  if (pendingCount === 0) {
    return { scanned: 0, updated: 0 };
  }

  const redemptions = await prisma.redemption.findMany({
    where: { pointsCost: null },
    select: {
      id: true,
      userId: true,
      timestamp: true,
      reward: { select: { pointsCost: true, title: true } },
    },
    orderBy: [{ timestamp: 'desc' }, { id: 'desc' }],
  });

  const userIds = [...new Set(redemptions.map((redemption) => redemption.userId))];
  const transactions = await prisma.transaction.findMany({
    where: {
      userId: { in: userIds },
      amount: { lt: 0 },
      reason: { startsWith: REWARD_REQUESTED_REASON_PREFIX },
    },
    orderBy: { timestamp: 'desc' },
    select: {
      userId: true,
      amount: true,
      timestamp: true,
    },
  });

  const unusedByUser = new Map<string, typeof transactions>();
  for (const transaction of transactions) {
    const list = unusedByUser.get(transaction.userId) ?? [];
    list.push(transaction);
    unusedByUser.set(transaction.userId, list);
  }

  const updates: Array<{ id: string; pointsCost: number }> = [];

  for (const redemption of redemptions) {
    const unused = unusedByUser.get(redemption.userId) ?? [];
    const matchIndex = unused.findIndex((transaction) => {
      return Math.abs(transaction.timestamp.getTime() - redemption.timestamp.getTime()) <= MATCH_WINDOW_MS;
    });

    if (matchIndex >= 0) {
      const [matched] = unused.splice(matchIndex, 1);
      updates.push({ id: redemption.id, pointsCost: Math.abs(matched.amount) });
      continue;
    }

    updates.push({ id: redemption.id, pointsCost: redemption.reward.pointsCost });
  }

  if (updates.length === 0) {
    return { scanned: redemptions.length, updated: 0 };
  }

  await prisma.$transaction(
    updates.map((update) =>
      prisma.redemption.updateMany({
        where: { id: update.id, pointsCost: null },
        data: { pointsCost: update.pointsCost },
      }),
    ),
  );

  return { scanned: redemptions.length, updated: updates.length };
}

export async function ensureLegacyRedemptionPointsBackfilled(): Promise<void> {
  await backfillLegacyRedemptionPoints();
}
