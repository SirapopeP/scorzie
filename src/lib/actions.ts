'use server';

import { prisma } from './prisma';
import { revalidatePath } from 'next/cache';

// --- Users ---
export async function getUsers() {
  return await prisma.user.findMany({
    orderBy: { name: 'asc' },
  });
}

export async function createUser(data: { name: string; role: 'PARENT' | 'CHILD'; pin?: string }) {
  await prisma.user.create({ data });
  revalidatePath('/');
}

// --- Tags ---
export async function getTags(type?: 'EARN' | 'SPEND') {
  return await prisma.tag.findMany({
    where: type ? { type } : undefined,
    orderBy: { name: 'asc' },
  });
}

export async function createTag(data: { name: string; type: 'EARN' | 'SPEND' }) {
  const tag = await prisma.tag.create({ data });
  return tag;
}

// --- Transactions & Points ---
export async function addPoints(data: {
  userId: string;
  amount: number;
  reason?: string;
  tagId?: string;
  newTagName?: string;
  createdById?: string;
}) {
  let finalTagId = data.tagId;

  // If a new tag name is provided, create it first
  if (data.newTagName && !finalTagId) {
    const type = data.amount > 0 ? 'EARN' : 'SPEND';
    const newTag = await createTag({ name: data.newTagName, type });
    finalTagId = newTag.id;
  }

  // Create transaction and update user points in a transaction
  await prisma.$transaction([
    prisma.transaction.create({
      data: {
        userId: data.userId,
        amount: data.amount,
        reason: data.reason,
        tagId: finalTagId,
        createdById: data.createdById,
      },
    }),
    prisma.user.update({
      where: { id: data.userId },
      data: {
        pointsBalance: {
          increment: data.amount,
        },
      },
    }),
  ]);

  revalidatePath('/');
}

export async function getTransactions(userId?: string) {
  return await prisma.transaction.findMany({
    where: userId ? { userId } : undefined,
    include: { tag: true, user: true, createdBy: true },
    orderBy: { timestamp: 'desc' },
    take: 50,
  });
}

// --- Rewards ---
export async function getRewards(activeOnly = false) {
  return await prisma.reward.findMany({
    where: activeOnly ? { isActive: true } : undefined,
    orderBy: { pointsCost: 'asc' },
    include: { proposedBy: true },
  });
}

export async function createReward(data: { title: string; pointsCost: number; imageUrl?: string }) {
  await prisma.reward.create({ data });
  revalidatePath('/');
}

export async function proposeReward(data: { title: string; pointsCost: number; proposedById: string }) {
  await prisma.reward.create({
    data: {
      title: data.title,
      pointsCost: data.pointsCost,
      isActive: false,
      proposedById: data.proposedById,
    },
  });
  revalidatePath('/');
}

export async function deleteReward(id: string) {
  await prisma.reward.delete({ where: { id } });
  revalidatePath('/');
}

export async function toggleRewardActive(id: string, isActive: boolean) {
  await prisma.reward.update({
    where: { id },
    data: { isActive },
  });
  revalidatePath('/');
}

// --- Redemptions ---
export async function requestRedemption(childId: string, rewardId: string) {
  const reward = await prisma.reward.findUnique({ where: { id: rewardId } });
  if (!reward) throw new Error("Reward not found");

  const child = await prisma.user.findUnique({ where: { id: childId } });
  if (!child) throw new Error("Child not found");

  if (child.pointsBalance < reward.pointsCost) {
    throw new Error("Not enough points");
  }

  // Deduct points immediately (optimistic hold) and create redemption request
  await prisma.$transaction([
    prisma.user.update({
      where: { id: childId },
      data: {
        pointsBalance: { decrement: reward.pointsCost },
      },
    }),
    prisma.transaction.create({
      data: {
        userId: childId,
        amount: -reward.pointsCost,
        reason: `Requested reward: ${reward.title}`,
        createdById: childId,
      },
    }),
    prisma.redemption.create({
      data: {
        childId,
        rewardId,
        status: 'PENDING',
      },
    }),
  ]);

  revalidatePath('/');
}

export async function updateRedemptionStatus(id: string, status: 'APPROVED' | 'REJECTED', parentId?: string) {
  const redemption = await prisma.redemption.findUnique({
    where: { id },
    include: { reward: true, child: true },
  });

  if (!redemption) throw new Error("Redemption not found");

  if (status === 'REJECTED') {
    // Refund points if rejected
    await prisma.$transaction([
      prisma.redemption.update({
        where: { id },
        data: { status },
      }),
      prisma.user.update({
        where: { id: redemption.childId },
        data: {
          pointsBalance: { increment: redemption.reward.pointsCost },
        },
      }),
      prisma.transaction.create({
        data: {
          userId: redemption.childId,
          amount: redemption.reward.pointsCost,
          reason: `Refund for rejected reward: ${redemption.reward.title}`,
          createdById: parentId,
        },
      }),
    ]);
  } else {
    // Just approve it
    await prisma.redemption.update({
      where: { id },
      data: { status },
    });
  }

  revalidatePath('/');
}

export async function getRedemptions(childId?: string) {
  return await prisma.redemption.findMany({
    where: childId ? { childId } : undefined,
    include: { reward: true, child: true },
    orderBy: { timestamp: 'desc' },
  });
}
