import type { Prisma } from '@prisma/client';
import { getLocalDateKey } from './dates';
import { decrementUserPointsIfEnough } from './points';
import { prisma } from './prisma';
import { addTimePoolBonusMinutes, removeTimePoolBonusMinutes } from './time-pool-store';
import { isRewardVisibleToViewer } from './reward-audience';
import { rewardRequestedReason } from './transaction-reasons';

export const WALLET_REDEMPTION_STATUS = 'APPROVED';

type RedemptionDb = Prisma.TransactionClient;

export type RedeemedCoupon = {
  redemptionId: string;
  rewardTitle: string;
  timeMinutes: number;
  pointsCost: number;
};

export type UsedCoupon = {
  addedMinutes: number;
  ownerId: string;
  ownerName: string;
  ownerRole: string;
  rewardTitle: string;
};

export type UseCouponActor = {
  id: string;
  role: string;
};

function isWalletReadyStatus(status: string): boolean {
  return status === WALLET_REDEMPTION_STATUS || status === 'PENDING';
}

export async function redeemRewardForUser(
  userId: string,
  rewardId: string,
  db: typeof prisma = prisma,
): Promise<RedeemedCoupon> {
  return db.$transaction(async (tx) => {
    const reward = await tx.reward.findUnique({
      where: { id: rewardId },
      include: { audienceMembers: { select: { userId: true } } },
    });
    if (!reward || !reward.isActive) throw new Error('Reward not found');

    const member = await tx.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });
    if (!member) throw new Error('Family member not found');
    if (!isRewardVisibleToViewer(reward, member)) {
      throw new Error('This coupon is not for you');
    }

    await decrementUserPointsIfEnough(tx, member.id, reward.pointsCost);

    await tx.transaction.create({
      data: {
        userId: member.id,
        amount: -reward.pointsCost,
        reason: rewardRequestedReason(reward.title),
        createdById: member.id,
      },
    });

    const redemption = await tx.redemption.create({
      data: {
        userId: member.id,
        rewardId: reward.id,
        status: WALLET_REDEMPTION_STATUS,
        pointsCost: reward.pointsCost,
      },
    });

    return {
      redemptionId: redemption.id,
      rewardTitle: reward.title,
      timeMinutes: reward.timeMinutes,
      pointsCost: reward.pointsCost,
    };
  });
}

export async function markRedemptionUsedForActor(
  actor: UseCouponActor,
  redemptionId: string,
  db: typeof prisma = prisma,
): Promise<UsedCoupon> {
  return db.$transaction(async (tx) => markRedemptionUsedInTransaction(tx, actor, redemptionId));
}

async function markRedemptionUsedInTransaction(
  tx: RedemptionDb,
  actor: UseCouponActor,
  redemptionId: string,
): Promise<UsedCoupon> {
  const redemption = await tx.redemption.findUnique({
    where: { id: redemptionId },
    include: {
      reward: { select: { title: true, timeMinutes: true } },
      user: { select: { id: true, name: true, role: true } },
    },
  });
  if (!redemption) throw new Error('Redemption not found');
  if (actor.role !== 'PARENT' && actor.id !== redemption.userId) {
    throw new Error('Forbidden');
  }
  if (!isWalletReadyStatus(redemption.status)) {
    throw new Error('Only wallet coupons can be used');
  }
  if (redemption.usedAt) {
    throw new Error('This reward is already marked as used');
  }

  const usedAt = new Date();
  const marked = await tx.redemption.updateMany({
    where: {
      id: redemptionId,
      status: { in: [WALLET_REDEMPTION_STATUS, 'PENDING'] },
      usedAt: null,
    },
    data: {
      status: WALLET_REDEMPTION_STATUS,
      usedAt,
      usedById: actor.id,
    },
  });
  if (marked.count !== 1) {
    throw new Error('This reward is already marked as used');
  }

  const timeMinutes = redemption.reward.timeMinutes;
  if (timeMinutes > 0) {
    await addTimePoolBonusMinutes(tx, redemption.userId, timeMinutes, usedAt);
  }

  return {
    addedMinutes: timeMinutes,
    ownerId: redemption.user.id,
    ownerName: redemption.user.name,
    ownerRole: redemption.user.role,
    rewardTitle: redemption.reward.title,
  };
}

export async function undoRedemptionUse(
  redemptionId: string,
  db: typeof prisma = prisma,
): Promise<void> {
  await db.$transaction(async (tx) => {
    const redemption = await tx.redemption.findUnique({
      where: { id: redemptionId },
      include: { reward: { select: { timeMinutes: true } } },
    });
    if (!redemption) throw new Error('Redemption not found');
    if (!isWalletReadyStatus(redemption.status)) {
      throw new Error('Only approved rewards can be marked as unused');
    }
    if (!redemption.usedAt) {
      throw new Error('This reward is already ready to use');
    }

    const usedAt = redemption.usedAt;
    const unmarked = await tx.redemption.updateMany({
      where: {
        id: redemptionId,
        status: { in: [WALLET_REDEMPTION_STATUS, 'PENDING'] },
        usedAt: { not: null },
      },
      data: {
        status: WALLET_REDEMPTION_STATUS,
        usedAt: null,
        usedById: null,
      },
    });
    if (unmarked.count !== 1) {
      throw new Error('This reward is already ready to use');
    }

    const timeMinutes = redemption.reward.timeMinutes;
    if (timeMinutes > 0 && getLocalDateKey(usedAt) === getLocalDateKey()) {
      await removeTimePoolBonusMinutes(tx, redemption.userId, timeMinutes);
    }
  });
}

export async function migratePendingRedemptionsIntoWallet(
  db: typeof prisma = prisma,
): Promise<number> {
  const updated = await db.redemption.updateMany({
    where: { status: 'PENDING' },
    data: { status: WALLET_REDEMPTION_STATUS },
  });
  return updated.count;
}
