'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from './prisma';
import { requireChild, requireParent, requireSession } from './auth';
import { hashPin, validatePin } from './pin';
import { getMissionDateKey } from './dates';

function revalidateApp() {
  revalidatePath('/');
  revalidatePath('/parent');
  revalidatePath('/parent/rewards');
  revalidatePath('/parent/missions');
  revalidatePath('/parent/family');
  revalidatePath('/child');
}

function normalizeOptionalText(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

// --- Users ---
export async function getUsers() {
  await requireParent();
  return prisma.user.findMany({
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      role: true,
      pointsBalance: true,
      pin: true,
    },
  }).then((users) =>
    users.map((user) => ({
      id: user.id,
      name: user.name,
      role: user.role,
      pointsBalance: user.pointsBalance,
      hasPin: Boolean(user.pin),
    })),
  );
}

export async function getFamilyMembers() {
  return getUsers();
}

export async function createFamilyMember(data: {
  name: string;
  role: 'PARENT' | 'CHILD';
  pin?: string;
}) {
  await requireParent();

  const name = data.name.trim();
  if (!name) {
    throw new Error('Name is required');
  }
  if (data.role !== 'PARENT' && data.role !== 'CHILD') {
    throw new Error('Invalid role');
  }

  const pin = data.pin?.trim() ?? '';
  if (data.role === 'PARENT') {
    const pinError = validatePin(pin);
    if (pinError) throw new Error(pinError);
  } else if (pin) {
    const pinError = validatePin(pin);
    if (pinError) throw new Error(pinError);
  }

  await prisma.user.create({
    data: {
      name,
      role: data.role,
      pin: pin ? await hashPin(pin) : null,
    },
  });

  revalidateApp();
}

export async function updateFamilyMember(data: {
  userId: string;
  name: string;
  pin?: string;
  clearPin?: boolean;
}) {
  await requireParent();

  const user = await prisma.user.findUnique({ where: { id: data.userId } });
  if (!user) throw new Error('User not found');

  const name = data.name.trim();
  if (!name) throw new Error('Name is required');

  let pinUpdate: string | null | undefined;
  if (data.clearPin) {
    if (user.role === 'PARENT') {
      throw new Error('Parents must keep a PIN');
    }
    pinUpdate = null;
  } else if (data.pin !== undefined && data.pin.trim() !== '') {
    const pinError = validatePin(data.pin);
    if (pinError) throw new Error(pinError);
    pinUpdate = await hashPin(data.pin.trim());
  }

  if (user.role === 'PARENT' && pinUpdate === undefined && !user.pin) {
    throw new Error('Parents must have a PIN');
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      name,
      ...(pinUpdate !== undefined ? { pin: pinUpdate } : {}),
    },
  });

  revalidateApp();
}

export async function deleteFamilyMember(userId: string) {
  const parent = await requireParent();
  if (parent.id === userId) {
    throw new Error('You cannot delete your own account');
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      transactions: { take: 1 },
      createdTransactions: { take: 1 },
      redemptions: { take: 1 },
      proposedRewards: { take: 1 },
      createdMissions: { take: 1 },
      assignedMissions: { take: 1 },
      missionSubmissions: { take: 1 },
      reviewedSubmissions: { take: 1 },
      fulfilledRedemptions: { take: 1 },
    },
  });

  if (!user) throw new Error('User not found');

  const hasHistory =
    user.transactions.length > 0 ||
    user.createdTransactions.length > 0 ||
    user.redemptions.length > 0 ||
    user.proposedRewards.length > 0 ||
    user.createdMissions.length > 0 ||
    user.assignedMissions.length > 0 ||
    user.missionSubmissions.length > 0 ||
    user.reviewedSubmissions.length > 0 ||
    user.fulfilledRedemptions.length > 0;

  if (hasHistory) {
    throw new Error('This family member has history and cannot be deleted');
  }

  if (user.role === 'PARENT') {
    const parentCount = await prisma.user.count({ where: { role: 'PARENT' } });
    if (parentCount <= 1) {
      throw new Error('At least one parent account is required');
    }
  }

  await prisma.user.delete({ where: { id: userId } });
  revalidateApp();
}

// --- Tags ---
export async function getTags(type?: 'EARN' | 'SPEND') {
  await requireParent();
  return prisma.tag.findMany({
    where: type ? { type } : undefined,
    orderBy: { name: 'asc' },
  });
}

export async function createTag(data: { name: string; type: 'EARN' | 'SPEND' }) {
  await requireParent();
  const name = data.name.trim();
  if (!name) throw new Error('Tag name is required');
  return prisma.tag.create({ data: { name, type: data.type } });
}

// --- Transactions & Points ---
export async function addPoints(data: {
  userId: string;
  amount: number;
  reason?: string;
  tagId?: string;
  newTagName?: string;
}) {
  const parent = await requireParent();

  const child = await prisma.user.findUnique({ where: { id: data.userId } });
  if (!child || child.role !== 'CHILD') {
    throw new Error('Child not found');
  }
  if (!Number.isInteger(data.amount) || data.amount === 0) {
    throw new Error('Amount must be a non-zero integer');
  }

  let finalTagId = data.tagId;
  if (data.newTagName && !finalTagId) {
    const type = data.amount > 0 ? 'EARN' : 'SPEND';
    const newTag = await createTag({ name: data.newTagName, type });
    finalTagId = newTag.id;
  }

  await prisma.$transaction([
    prisma.transaction.create({
      data: {
        userId: child.id,
        amount: data.amount,
        reason: normalizeOptionalText(data.reason),
        tagId: finalTagId,
        createdById: parent.id,
      },
    }),
    prisma.user.update({
      where: { id: child.id },
      data: {
        pointsBalance: {
          increment: data.amount,
        },
      },
    }),
  ]);

  revalidateApp();
}

export async function getTransactions(userId?: string) {
  const session = await requireSession();
  const scopedUserId = session.role === 'CHILD' ? session.id : userId;

  return prisma.transaction.findMany({
    where: scopedUserId ? { userId: scopedUserId } : undefined,
    include: { tag: true, user: true, createdBy: true },
    orderBy: { timestamp: 'desc' },
    take: 50,
  });
}

// --- Rewards ---
export async function getRewards(activeOnly = false) {
  const session = await requireSession();
  const onlyActive = session.role === 'CHILD' ? true : activeOnly;

  return prisma.reward.findMany({
    where: onlyActive ? { isActive: true } : undefined,
    orderBy: { pointsCost: 'asc' },
    include: { proposedBy: true },
  });
}

export async function createReward(data: { title: string; pointsCost: number; imageUrl?: string }) {
  await requireParent();
  const title = data.title.trim();
  if (!title) throw new Error('Title is required');
  if (!Number.isInteger(data.pointsCost) || data.pointsCost <= 0) {
    throw new Error('Points cost must be greater than 0');
  }

  await prisma.reward.create({
    data: {
      title,
      pointsCost: data.pointsCost,
      imageUrl: data.imageUrl,
    },
  });
  revalidateApp();
}

export async function proposeReward(data: { title: string; pointsCost: number }) {
  const child = await requireChild();
  const title = data.title.trim();
  if (!title) throw new Error('Title is required');
  if (!Number.isInteger(data.pointsCost) || data.pointsCost <= 0) {
    throw new Error('Points cost must be greater than 0');
  }

  await prisma.reward.create({
    data: {
      title,
      pointsCost: data.pointsCost,
      isActive: false,
      proposedById: child.id,
    },
  });
  revalidateApp();
}

export async function deleteReward(id: string) {
  await requireParent();
  await prisma.reward.delete({ where: { id } });
  revalidateApp();
}

export async function toggleRewardActive(id: string, isActive: boolean) {
  await requireParent();
  await prisma.reward.update({
    where: { id },
    data: { isActive },
  });
  revalidateApp();
}

// --- Redemptions ---
export async function requestRedemption(rewardId: string) {
  const childSession = await requireChild();

  const reward = await prisma.reward.findUnique({ where: { id: rewardId } });
  if (!reward || !reward.isActive) throw new Error('Reward not found');

  const child = await prisma.user.findUnique({ where: { id: childSession.id } });
  if (!child) throw new Error('Child not found');

  if (child.pointsBalance < reward.pointsCost) {
    throw new Error('Not enough points');
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: child.id },
      data: {
        pointsBalance: { decrement: reward.pointsCost },
      },
    }),
    prisma.transaction.create({
      data: {
        userId: child.id,
        amount: -reward.pointsCost,
        reason: `Requested reward: ${reward.title}`,
        createdById: child.id,
      },
    }),
    prisma.redemption.create({
      data: {
        childId: child.id,
        rewardId,
        status: 'PENDING',
      },
    }),
  ]);

  revalidateApp();
}

export async function updateRedemptionStatus(id: string, status: 'APPROVED' | 'REJECTED') {
  const parent = await requireParent();

  const redemption = await prisma.redemption.findUnique({
    where: { id },
    include: { reward: true, child: true },
  });

  if (!redemption) throw new Error('Redemption not found');
  if (redemption.status !== 'PENDING') throw new Error('Redemption is already reviewed');

  if (status === 'REJECTED') {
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
          createdById: parent.id,
        },
      }),
    ]);
  } else {
    await prisma.redemption.update({
      where: { id },
      data: { status },
    });
  }

  revalidateApp();
}

export async function markRedemptionUsed(id: string) {
  const parent = await requireParent();

  const redemption = await prisma.redemption.findUnique({ where: { id } });
  if (!redemption) throw new Error('Redemption not found');
  if (redemption.status !== 'APPROVED') {
    throw new Error('Only approved rewards can be marked as used');
  }
  if (redemption.usedAt) {
    throw new Error('This reward is already marked as used');
  }

  await prisma.redemption.update({
    where: { id },
    data: {
      usedAt: new Date(),
      usedById: parent.id,
    },
  });

  revalidateApp();
}

export async function undoRedemptionUsed(id: string) {
  await requireParent();

  const redemption = await prisma.redemption.findUnique({ where: { id } });
  if (!redemption) throw new Error('Redemption not found');
  if (redemption.status !== 'APPROVED') {
    throw new Error('Only approved rewards can be marked as unused');
  }
  if (!redemption.usedAt) {
    throw new Error('This reward is already ready to use');
  }

  await prisma.redemption.update({
    where: { id },
    data: {
      usedAt: null,
      usedById: null,
    },
  });

  revalidateApp();
}

export async function getRedemptions(childId?: string) {
  const session = await requireSession();
  const scopedChildId = session.role === 'CHILD' ? session.id : childId;

  return prisma.redemption.findMany({
    where: scopedChildId ? { childId: scopedChildId } : undefined,
    include: { reward: true, child: true, usedBy: true },
    orderBy: { timestamp: 'desc' },
  });
}

// --- Missions ---
export async function getMissions() {
  await requireParent();
  return prisma.mission.findMany({
    where: { isArchived: false },
    include: { assignedChild: true, createdBy: true },
    orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
  });
}

export async function createMission(data: {
  title: string;
  description?: string;
  points: number;
  frequency: 'ONE_TIME' | 'DAILY';
  assignedChildId?: string | null;
}) {
  const parent = await requireParent();
  const title = data.title.trim();
  if (!title) throw new Error('Title is required');
  if (!Number.isInteger(data.points) || data.points <= 0) {
    throw new Error('Points must be greater than 0');
  }
  if (data.frequency !== 'ONE_TIME' && data.frequency !== 'DAILY') {
    throw new Error('Invalid mission frequency');
  }

  if (data.assignedChildId) {
    const child = await prisma.user.findUnique({ where: { id: data.assignedChildId } });
    if (!child || child.role !== 'CHILD') {
      throw new Error('Assigned child not found');
    }
  }

  await prisma.mission.create({
    data: {
      title,
      description: normalizeOptionalText(data.description),
      points: data.points,
      frequency: data.frequency,
      assignedChildId: data.assignedChildId || null,
      createdById: parent.id,
    },
  });

  revalidateApp();
}

export async function updateMission(data: {
  id: string;
  title: string;
  description?: string;
  points: number;
  frequency: 'ONE_TIME' | 'DAILY';
  assignedChildId?: string | null;
}) {
  await requireParent();

  const mission = await prisma.mission.findUnique({ where: { id: data.id } });
  if (!mission || mission.isArchived) throw new Error('Mission not found');

  const title = data.title.trim();
  if (!title) throw new Error('Title is required');
  if (!Number.isInteger(data.points) || data.points <= 0) {
    throw new Error('Points must be greater than 0');
  }
  if (data.frequency !== 'ONE_TIME' && data.frequency !== 'DAILY') {
    throw new Error('Invalid mission frequency');
  }

  if (data.assignedChildId) {
    const child = await prisma.user.findUnique({ where: { id: data.assignedChildId } });
    if (!child || child.role !== 'CHILD') {
      throw new Error('Assigned child not found');
    }
  }

  await prisma.mission.update({
    where: { id: data.id },
    data: {
      title,
      description: normalizeOptionalText(data.description),
      points: data.points,
      frequency: data.frequency,
      assignedChildId: data.assignedChildId || null,
    },
  });

  revalidateApp();
}

export async function toggleMissionActive(id: string, isActive: boolean) {
  await requireParent();
  await prisma.mission.update({
    where: { id },
    data: { isActive },
  });
  revalidateApp();
}

export async function deleteMission(id: string) {
  await requireParent();

  const submissionCount = await prisma.missionSubmission.count({
    where: { missionId: id },
  });

  if (submissionCount > 0) {
    await prisma.mission.update({
      where: { id },
      data: { isActive: false, isArchived: true },
    });
  } else {
    await prisma.mission.delete({ where: { id } });
  }

  revalidateApp();
}

export async function getPendingMissionSubmissions() {
  await requireParent();
  return prisma.missionSubmission.findMany({
    where: { status: 'PENDING' },
    include: { mission: true, child: true },
    orderBy: { submittedAt: 'desc' },
  });
}

export async function reviewMissionSubmission(
  submissionId: string,
  status: 'APPROVED' | 'REJECTED',
  reviewerNote?: string,
) {
  const parent = await requireParent();

  await prisma.$transaction(async (tx) => {
    const submission = await tx.missionSubmission.findUnique({
      where: { id: submissionId },
      include: { mission: true },
    });

    if (!submission) throw new Error('Submission not found');
    if (submission.status !== 'PENDING') throw new Error('Submission is already reviewed');

    await tx.missionSubmission.update({
      where: { id: submissionId },
      data: {
        status,
        reviewerNote: normalizeOptionalText(reviewerNote),
        reviewedById: parent.id,
        reviewedAt: new Date(),
      },
    });

    if (status === 'APPROVED') {
      await tx.transaction.create({
        data: {
          userId: submission.childId,
          amount: submission.mission.points,
          reason: `Mission approved: ${submission.mission.title}`,
          createdById: parent.id,
        },
      });
      await tx.user.update({
        where: { id: submission.childId },
        data: {
          pointsBalance: { increment: submission.mission.points },
        },
      });
    }
  });

  revalidateApp();
}

export async function getChildMissions() {
  const child = await requireChild();
  const todayKey = getMissionDateKey('DAILY');

  const missions = await prisma.mission.findMany({
    where: {
      isActive: true,
      isArchived: false,
      OR: [{ assignedChildId: null }, { assignedChildId: child.id }],
    },
    orderBy: [{ frequency: 'asc' }, { title: 'asc' }],
  });

  const submissions = await prisma.missionSubmission.findMany({
    where: { childId: child.id },
    include: { mission: true },
    orderBy: { submittedAt: 'desc' },
  });

  const missionCards = missions.map((mission) => {
    const dateKey = getMissionDateKey(mission.frequency);
    const relevant = submissions.filter(
      (submission) => submission.missionId === mission.id && submission.dateKey === dateKey,
    );
    const pending = relevant.find((submission) => submission.status === 'PENDING');
    const approved = relevant.find((submission) => submission.status === 'APPROVED');
    const latest = relevant[0];

    let status: 'AVAILABLE' | 'PENDING' | 'COMPLETED' = 'AVAILABLE';
    if (approved) status = 'COMPLETED';
    else if (pending) status = 'PENDING';

    return {
      ...mission,
      dateKey,
      status,
      latestSubmission: latest ?? null,
    };
  });

  return {
    todayKey,
    missions: missionCards,
    history: submissions.slice(0, 20),
  };
}

export async function submitMission(missionId: string, childNote?: string) {
  const child = await requireChild();

  const mission = await prisma.mission.findUnique({ where: { id: missionId } });
  if (!mission || !mission.isActive || mission.isArchived) {
    throw new Error('Mission is not available');
  }
  if (mission.assignedChildId && mission.assignedChildId !== child.id) {
    throw new Error('This mission is not assigned to you');
  }

  const dateKey = getMissionDateKey(mission.frequency);

  await prisma.$transaction(async (tx) => {
    const blocking = await tx.missionSubmission.findFirst({
      where: {
        missionId: mission.id,
        childId: child.id,
        dateKey,
        status: { in: ['PENDING', 'APPROVED'] },
      },
    });

    if (blocking?.status === 'PENDING') {
      throw new Error('This mission is already waiting for approval');
    }
    if (blocking?.status === 'APPROVED') {
      throw new Error(
        mission.frequency === 'DAILY'
          ? 'This mission is already completed today'
          : 'This mission is already completed',
      );
    }

    await tx.missionSubmission.create({
      data: {
        missionId: mission.id,
        childId: child.id,
        status: 'PENDING',
        childNote: normalizeOptionalText(childNote),
        dateKey,
      },
    });
  });

  revalidateApp();
}
