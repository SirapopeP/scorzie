import { PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';

const REWARD_REQUESTED_REASON_PREFIX = 'Requested reward:';
const MATCH_WINDOW_MS = 5000;

function sqlitePathFromUrl(connectionString) {
  return connectionString.replace(/^file:/, '');
}

const connectionString = process.env.DATABASE_URL || 'file:./dev.db';
const adapter = new PrismaBetterSqlite3({ url: sqlitePathFromUrl(connectionString) });
const prisma = new PrismaClient({ adapter });

async function backfillLegacyRedemptionPoints() {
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
      reward: { select: { pointsCost: true } },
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

  const unusedByUser = new Map();
  for (const transaction of transactions) {
    const list = unusedByUser.get(transaction.userId) ?? [];
    list.push(transaction);
    unusedByUser.set(transaction.userId, list);
  }

  const updates = [];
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

try {
  const result = await backfillLegacyRedemptionPoints();
  if (result.scanned === 0) {
    console.log('Redemption-points backfill: no legacy rows with NULL pointsCost.');
  } else {
    console.log(
      `Redemption-points backfill: updated ${result.updated} of ${result.scanned} legacy rows.`,
    );
  }
} finally {
  await prisma.$disconnect();
}
