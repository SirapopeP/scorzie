import { createHash } from 'crypto';
import { prisma } from './prisma';

const SYNC_VERSION_TTL_MS = 30_000;

type SyncVersionCache = {
  version: string;
  expiresAt: number;
};

type SyncVersionGlobal = {
  scorzieSyncVersion?: SyncVersionCache | null;
};

const globalForSyncVersion = globalThis as unknown as SyncVersionGlobal;

export function invalidateSyncVersion(): void {
  globalForSyncVersion.scorzieSyncVersion = null;
}

function toMillis(value: Date | null | undefined): number {
  return value ? value.getTime() : 0;
}

function statusCounts(
  groups: Array<{ status: string; _count: { _all: number } }>,
): Record<string, number> {
  return groups.reduce<Record<string, number>>((counts, group) => {
    counts[group.status] = group._count._all;
    return counts;
  }, {});
}

async function computeSyncVersion(): Promise<string> {
  const [
    users,
    missions,
    submissions,
    submissionStatuses,
    redemptions,
    redemptionStatuses,
    unusedApprovedRedemptions,
    transactions,
    rewards,
    rewardAudienceMembers,
    activeRewards,
    proposedRewards,
    tags,
    categories,
    clawCabinet,
    clawPlays,
    dollCatches,
    dollCatchOwners,
    dollTrades,
    timePools,
  ] = await Promise.all([
    prisma.user.findMany({
      orderBy: { id: 'asc' },
      select: {
        id: true,
        name: true,
        role: true,
        pointsBalance: true,
        theme: true,
        colorMode: true,
        bio: true,
        avatarConfig: true,
      },
    }),
    prisma.mission.findMany({
      orderBy: { id: 'asc' },
      select: {
        id: true,
        updatedAt: true,
        createdAt: true,
        reopenedAt: true,
        round: true,
        points: true,
        categoryId: true,
        isActive: true,
        isArchived: true,
      },
    }),
    prisma.missionSubmission.aggregate({
      _count: { _all: true },
      _max: { submittedAt: true, reviewedAt: true },
      _sum: { awardedPoints: true, round: true },
    }),
    prisma.missionSubmission.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    prisma.redemption.aggregate({
      _count: { _all: true },
      _max: { timestamp: true, usedAt: true },
    }),
    prisma.redemption.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    prisma.redemption.count({
      where: { status: { in: ['APPROVED', 'PENDING'] }, usedAt: null },
    }),
    prisma.transaction.aggregate({
      _count: { _all: true },
      _max: { timestamp: true },
      _sum: { amount: true },
    }),
    prisma.reward.findMany({
      orderBy: { id: 'asc' },
      select: {
        id: true,
        title: true,
        pointsCost: true,
        timeMinutes: true,
        isActive: true,
        proposedById: true,
        createdById: true,
        categoryId: true,
        proposalRejected: true,
        createdAt: true,
        audience: true,
      },
    }),
    prisma.rewardAudienceMember.findMany({
      orderBy: [{ rewardId: 'asc' }, { userId: 'asc' }],
      select: { rewardId: true, userId: true },
    }),
    prisma.reward.count({ where: { isActive: true } }),
    prisma.reward.count({
      where: { isActive: false, proposedById: { not: null }, proposalRejected: false },
    }),
    prisma.tag.findMany({
      orderBy: { id: 'asc' },
      select: { id: true, name: true, type: true },
    }),
    prisma.category.findMany({
      orderBy: { id: 'asc' },
      select: {
        id: true,
        slug: true,
        type: true,
        name: true,
        defaultPoints: true,
        sortOrder: true,
        isActive: true,
        updatedAt: true,
      },
    }),
    prisma.clawCabinet.findUnique({
      where: { id: 'family' },
      select: { cycleId: true, resetAt: true, resetsAt: true },
    }),
    prisma.clawPlay.aggregate({
      _count: { _all: true },
      _max: { startedAt: true, finishedAt: true },
    }),
    prisma.dollCatch.aggregate({
      _count: { _all: true },
      _max: { caughtAt: true },
    }),
    prisma.dollCatch.findMany({
      orderBy: { id: 'asc' },
      select: { id: true, userId: true },
    }),
    prisma.dollTrade.findMany({
      orderBy: { id: 'asc' },
      select: { id: true, status: true, resolvedAt: true },
    }),
    prisma.timePool.findMany({
      orderBy: { userId: 'asc' },
      select: {
        userId: true,
        weekdayQuotaMinutes: true,
        weekendQuotaMinutes: true,
        label: true,
        poolDate: true,
        remainingSeconds: true,
        bonusSeconds: true,
        runningSince: true,
      },
    }),
  ]);

  const payload = {
    users,
    missions: missions.map((mission) => ({
      ...mission,
      updatedAt: toMillis(mission.updatedAt),
      createdAt: toMillis(mission.createdAt),
      reopenedAt: toMillis(mission.reopenedAt),
    })),
    submissions: {
      count: submissions._count._all,
      submittedAt: toMillis(submissions._max.submittedAt),
      reviewedAt: toMillis(submissions._max.reviewedAt),
      awardedPoints: submissions._sum.awardedPoints ?? 0,
      roundSum: submissions._sum.round ?? 0,
      statuses: statusCounts(submissionStatuses),
    },
    redemptions: {
      count: redemptions._count._all,
      timestamp: toMillis(redemptions._max.timestamp),
      usedAt: toMillis(redemptions._max.usedAt),
      unusedApproved: unusedApprovedRedemptions,
      statuses: statusCounts(redemptionStatuses),
    },
    transactions: {
      count: transactions._count._all,
      timestamp: toMillis(transactions._max.timestamp),
      amountSum: transactions._sum.amount ?? 0,
    },
    rewards: {
      items: rewards.map((reward) => ({
        ...reward,
        createdAt: toMillis(reward.createdAt),
      })),
      active: activeRewards,
      proposed: proposedRewards,
      audienceMembers: rewardAudienceMembers,
    },
    tags,
    categories: categories.map((category) => ({
      ...category,
      updatedAt: toMillis(category.updatedAt),
    })),
    claw: {
      cabinet: clawCabinet
        ? {
            cycleId: clawCabinet.cycleId,
            resetAt: toMillis(clawCabinet.resetAt),
            resetsAt: toMillis(clawCabinet.resetsAt),
          }
        : null,
      plays: {
        count: clawPlays._count._all,
        startedAt: toMillis(clawPlays._max.startedAt),
        finishedAt: toMillis(clawPlays._max.finishedAt),
      },
      catches: {
        count: dollCatches._count._all,
        caughtAt: toMillis(dollCatches._max.caughtAt),
        owners: dollCatchOwners,
      },
      trades: dollTrades.map((trade) => ({
        id: trade.id,
        status: trade.status,
        resolvedAt: toMillis(trade.resolvedAt),
      })),
    },
    timePools: timePools.map((pool) => ({
      ...pool,
      runningSince: toMillis(pool.runningSince),
    })),
  };

  return createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 16);
}

export async function getSyncVersion(): Promise<string> {
  const cached = globalForSyncVersion.scorzieSyncVersion;
  if (cached && cached.expiresAt > Date.now()) {
    return cached.version;
  }

  const version = await computeSyncVersion();
  globalForSyncVersion.scorzieSyncVersion = {
    version,
    expiresAt: Date.now() + SYNC_VERSION_TTL_MS,
  };
  return version;
}
