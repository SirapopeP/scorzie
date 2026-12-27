'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from './prisma';
import { requireChild, requireParent, requireSession } from './auth';
import { hashPin, validatePin } from './pin';
import { getMissionDateKey } from './dates';
import { isColorMode, isThemeId } from './theme';
import { getActiveCategories, resolveCategoryId } from './categories';

function revalidateApp() {
  revalidatePath('/');
  revalidatePath('/parent');
  revalidatePath('/parent/rewards');
  revalidatePath('/parent/missions');
  revalidatePath('/parent/family');
  revalidatePath('/child');
  revalidatePath('/child/missions');
  revalidatePath('/overview');
}

function normalizeOptionalText(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export async function updateThemePreference(data: { theme: string; colorMode: string }) {
  const session = await requireSession();
  if (!isThemeId(data.theme) || !isColorMode(data.colorMode)) {
    throw new Error('Invalid theme preference');
  }

  await prisma.user.update({
    where: { id: session.id },
    data: {
      theme: data.theme,
      colorMode: data.colorMode,
    },
  });

  revalidatePath('/');
  revalidatePath('/parent');
  revalidatePath('/child');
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

export async function getAssignableFamilyMembers() {
  const session = await requireSession();
  return prisma.user.findMany({
    where: { id: { not: session.id } },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, role: true },
  });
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

  const member = await prisma.user.findUnique({ where: { id: data.userId } });
  if (!member) {
    throw new Error('Family member not found');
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
        userId: member.id,
        amount: data.amount,
        reason: normalizeOptionalText(data.reason),
        tagId: finalTagId,
        createdById: parent.id,
      },
    }),
    prisma.user.update({
      where: { id: member.id },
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
  const scopedUserId = session.role === 'PARENT' ? userId : session.id;

  return prisma.transaction.findMany({
    where: scopedUserId ? { userId: scopedUserId } : undefined,
    include: { tag: true, user: true, createdBy: true },
    orderBy: { timestamp: 'desc' },
    take: 50,
  });
}

// --- Rewards ---
export async function getMissionCategories() {
  await requireSession();
  return getActiveCategories('MISSION');
}

export async function getRewardCategories() {
  await requireSession();
  return getActiveCategories('REWARD');
}

export async function getRewards(activeOnly = false) {
  const session = await requireSession();
  const onlyActive = session.role === 'PARENT' ? activeOnly : true;

  return prisma.reward.findMany({
    where: onlyActive ? { isActive: true } : undefined,
    orderBy: { pointsCost: 'asc' },
    include: {
      proposedBy: true,
      category: { select: { id: true, slug: true, name: true, defaultPoints: true } },
    },
  });
}

export async function createReward(data: {
  title: string;
  pointsCost: number;
  imageUrl?: string;
  categoryId?: string | null;
}) {
  await requireParent();
  const title = data.title.trim();
  if (!title) throw new Error('Title is required');
  if (!Number.isInteger(data.pointsCost) || data.pointsCost <= 0) {
    throw new Error('Points cost must be greater than 0');
  }

  const categoryId = await resolveCategoryId(data.categoryId, 'REWARD');

  await prisma.reward.create({
    data: {
      title,
      pointsCost: data.pointsCost,
      imageUrl: data.imageUrl,
      categoryId,
    },
  });
  revalidateApp();
}

export async function updateReward(data: {
  id: string;
  title: string;
  pointsCost: number;
  categoryId?: string | null;
}) {
  await requireParent();
  if (!data.id?.trim()) throw new Error('Reward is required');

  const reward = await prisma.reward.findUnique({ where: { id: data.id } });
  if (!reward) throw new Error('Reward not found');

  const title = data.title.trim();
  if (!title) throw new Error('Title is required');
  if (!Number.isInteger(data.pointsCost) || data.pointsCost <= 0) {
    throw new Error('Points cost must be greater than 0');
  }

  const categoryId = await resolveCategoryId(data.categoryId, 'REWARD', reward.categoryId);

  await prisma.reward.update({
    where: { id: reward.id },
    data: {
      title,
      pointsCost: data.pointsCost,
      categoryId,
    },
  });
  revalidateApp();
}

export async function proposeReward(data: {
  title: string;
  pointsCost: number;
  categoryId?: string | null;
}) {
  const child = await requireChild();
  const title = data.title.trim();
  if (!title) throw new Error('Title is required');
  if (!Number.isInteger(data.pointsCost) || data.pointsCost <= 0) {
    throw new Error('Points cost must be greater than 0');
  }

  const categoryId = await resolveCategoryId(data.categoryId, 'REWARD');

  await prisma.reward.create({
    data: {
      title,
      pointsCost: data.pointsCost,
      isActive: false,
      proposedById: child.id,
      categoryId,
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
  const session = await requireSession();

  const reward = await prisma.reward.findUnique({ where: { id: rewardId } });
  if (!reward || !reward.isActive) throw new Error('Reward not found');

  const member = await prisma.user.findUnique({ where: { id: session.id } });
  if (!member) throw new Error('Family member not found');

  if (member.pointsBalance < reward.pointsCost) {
    throw new Error('Not enough points');
  }

  const parentCount = await prisma.user.count({ where: { role: 'PARENT' } });
  const autoApprove = member.role === 'PARENT' && parentCount <= 1;

  await prisma.$transaction([
    prisma.user.update({
      where: { id: member.id },
      data: {
        pointsBalance: { decrement: reward.pointsCost },
      },
    }),
    prisma.transaction.create({
      data: {
        userId: member.id,
        amount: -reward.pointsCost,
        reason: `Requested reward: ${reward.title}`,
        createdById: member.id,
      },
    }),
    prisma.redemption.create({
      data: {
        userId: member.id,
        rewardId,
        status: autoApprove ? 'APPROVED' : 'PENDING',
      },
    }),
  ]);

  revalidateApp();
}

export async function updateRedemptionStatus(id: string, status: 'APPROVED' | 'REJECTED') {
  const parent = await requireParent();

  const redemption = await prisma.redemption.findUnique({
    where: { id },
    include: { reward: true, user: true },
  });

  if (!redemption) throw new Error('Redemption not found');
  if (redemption.status !== 'PENDING') throw new Error('Redemption is already reviewed');
  if (redemption.userId === parent.id) {
    throw new Error('You cannot approve or reject your own redemption');
  }

  if (status === 'REJECTED') {
    await prisma.$transaction([
      prisma.redemption.update({
        where: { id },
        data: { status },
      }),
      prisma.user.update({
        where: { id: redemption.userId },
        data: {
          pointsBalance: { increment: redemption.reward.pointsCost },
        },
      }),
      prisma.transaction.create({
        data: {
          userId: redemption.userId,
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

export async function getRedemptions(userId?: string) {
  const session = await requireSession();
  const scopedUserId = session.role === 'PARENT' ? userId : session.id;

  return prisma.redemption.findMany({
    where: scopedUserId ? { userId: scopedUserId } : undefined,
    include: { reward: true, user: true, usedBy: true },
    orderBy: { timestamp: 'desc' },
  });
}

// --- Missions ---
async function assertCanManageMission(missionId: string) {
  const session = await requireSession();
  const mission = await prisma.mission.findUnique({ where: { id: missionId } });
  if (!mission || mission.isArchived) throw new Error('Mission not found');
  if (mission.createdById !== session.id && session.role !== 'PARENT') {
    throw new Error('Forbidden');
  }
  return { session, mission };
}

async function assertAssignableUser(assignedUserId: string | null | undefined, creatorId: string | null) {
  if (!assignedUserId) return;
  if (creatorId && assignedUserId === creatorId) {
    throw new Error('You cannot assign a mission to its creator');
  }
  const member = await prisma.user.findUnique({ where: { id: assignedUserId } });
  if (!member) throw new Error('Assigned family member not found');
}

type MissionDetailsInput = {
  title: string;
  description?: string;
  points: number;
  frequency: 'ONE_TIME' | 'DAILY';
  assignedUserId?: string | null;
  categoryId?: string | null;
};

function parseMissionDetails(data: MissionDetailsInput) {
  if (typeof data.title !== 'string') throw new Error('Title is required');
  const title = data.title.trim();
  if (!title) throw new Error('Title is required');
  if (!Number.isInteger(data.points) || data.points <= 0) {
    throw new Error('Points must be a positive integer');
  }
  if (data.frequency !== 'ONE_TIME' && data.frequency !== 'DAILY') {
    throw new Error('Invalid mission frequency');
  }

  return {
    title,
    description: normalizeOptionalText(data.description),
    points: data.points,
    frequency: data.frequency,
    assignedUserId: data.assignedUserId || null,
    categoryId: data.categoryId || null,
  };
}

async function saveMissionDetails(
  mission: { id: string; createdById: string | null; categoryId: string | null },
  data: MissionDetailsInput,
  extra?: { isActive?: boolean },
) {
  const details = parseMissionDetails(data);
  await assertAssignableUser(details.assignedUserId, mission.createdById);
  const categoryId = await resolveCategoryId(details.categoryId, 'MISSION', mission.categoryId);

  if (extra?.isActive !== undefined && typeof extra.isActive !== 'boolean') {
    throw new Error('Active status must be true or false');
  }

  // Update only the mission definition. Approved transactions and past
  // submissions keep the points, titles, and date keys recorded at review time.
  await prisma.mission.update({
    where: { id: mission.id },
    data: {
      title: details.title,
      description: details.description,
      points: details.points,
      frequency: details.frequency,
      assignedUserId: details.assignedUserId,
      categoryId,
      ...(typeof extra?.isActive === 'boolean' ? { isActive: extra.isActive } : {}),
    },
  });
}

function currentRoundSubmissions<T extends { round: number; status: string }>(
  missionRound: number,
  submissions: T[],
) {
  return submissions.filter((submission) => submission.round === missionRound);
}

function isMissionCreator(createdById: string | null, userId: string) {
  return Boolean(createdById) && createdById === userId;
}

function canReopenMission(
  session: { id: string },
  mission: {
    frequency: string;
    isActive: boolean;
    createdById: string | null;
    round: number;
    submissions: { round: number; status: string }[];
  },
) {
  if (!mission.isActive || mission.frequency !== 'ONE_TIME') return false;
  if (!isMissionCreator(mission.createdById, session.id)) return false;
  const current = currentRoundSubmissions(mission.round, mission.submissions);
  const hasPending = current.some((submission) => submission.status === 'PENDING');
  const hasApproved = current.some((submission) => submission.status === 'APPROVED');
  return hasApproved && !hasPending;
}

export async function getMissions() {
  const session = await requireSession();
  const missions = await prisma.mission.findMany({
    where: {
      isArchived: false,
      ...(session.role === 'PARENT' ? {} : { createdById: session.id }),
    },
    include: {
      assignedUser: true,
      createdBy: true,
      category: { select: { id: true, slug: true, name: true, defaultPoints: true } },
      submissions: { select: { status: true, round: true } },
    },
    orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
  });

  return missions.map(({ submissions, ...mission }) => ({
    ...mission,
    canReopen: canReopenMission(session, { ...mission, submissions }),
  }));
}

export async function createMission(data: {
  title: string;
  description?: string;
  points: number;
  frequency: 'ONE_TIME' | 'DAILY';
  assignedUserId?: string | null;
  categoryId?: string | null;
}) {
  const session = await requireSession();
  const details = parseMissionDetails(data);

  await assertAssignableUser(details.assignedUserId, session.id);
  const categoryId = await resolveCategoryId(details.categoryId, 'MISSION');

  await prisma.mission.create({
    data: {
      title: details.title,
      description: details.description,
      points: details.points,
      frequency: details.frequency,
      assignedUserId: details.assignedUserId,
      createdById: session.id,
      categoryId,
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
  assignedUserId?: string | null;
  categoryId?: string | null;
  isActive?: boolean;
}) {
  await requireParent();

  if (!data.id?.trim()) throw new Error('Mission is required');

  const mission = await prisma.mission.findUnique({ where: { id: data.id } });
  if (!mission || mission.isArchived) throw new Error('Mission not found');

  await saveMissionDetails(mission, data, { isActive: data.isActive });
  revalidateApp();
}

export async function updateOwnMission(data: {
  id: string;
  title: string;
  description?: string;
  points: number;
  frequency: 'ONE_TIME' | 'DAILY';
  assignedUserId?: string | null;
  categoryId?: string | null;
}) {
  const session = await requireSession();
  if (!data.id?.trim()) throw new Error('Mission is required');

  const mission = await prisma.mission.findUnique({ where: { id: data.id } });
  if (!mission || mission.isArchived) throw new Error('Mission not found');
  if (mission.createdById !== session.id) {
    throw new Error('Forbidden');
  }

  await saveMissionDetails(mission, data);
  revalidateApp();
}

export async function reopenMission(id: string) {
  const session = await requireSession();
  if (!id?.trim()) throw new Error('Mission is required');

  const mission = await prisma.mission.findUnique({
    where: { id },
    include: { submissions: { select: { status: true, round: true } } },
  });
  if (!mission || mission.isArchived) throw new Error('Mission not found');
  if (!isMissionCreator(mission.createdById, session.id)) {
    throw new Error('Forbidden');
  }
  if (!mission.isActive) throw new Error('Only active missions can be re-opened');
  if (mission.frequency !== 'ONE_TIME') {
    throw new Error('Only one-time missions can be re-opened');
  }

  const current = currentRoundSubmissions(mission.round, mission.submissions);
  if (current.some((submission) => submission.status === 'PENDING')) {
    throw new Error('This mission is waiting for approval');
  }
  if (!current.some((submission) => submission.status === 'APPROVED')) {
    throw new Error('Only completed one-time missions can be re-opened');
  }

  await prisma.mission.update({
    where: { id: mission.id },
    data: {
      round: mission.round + 1,
      reopenedAt: new Date(),
    },
  });

  revalidateApp();
}

export async function toggleMissionActive(id: string, isActive: boolean) {
  await assertCanManageMission(id);
  await prisma.mission.update({
    where: { id },
    data: { isActive },
  });
  revalidateApp();
}

export async function deleteMission(id: string) {
  await assertCanManageMission(id);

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
  const session = await requireSession();
  const pending = await prisma.missionSubmission.findMany({
    where: { status: 'PENDING' },
    include: { mission: { include: { createdBy: true } }, user: true },
    orderBy: { submittedAt: 'desc' },
  });

  return pending.filter((submission) => {
    if (submission.userId === session.id) return false;
    if (submission.mission.createdById === session.id) return true;
    return session.role === 'PARENT' && !submission.mission.createdById;
  });
}

export async function reviewMissionSubmission(
  submissionId: string,
  status: 'APPROVED' | 'REJECTED',
  reviewerNote?: string,
) {
  const session = await requireSession();

  await prisma.$transaction(async (tx) => {
    const submission = await tx.missionSubmission.findUnique({
      where: { id: submissionId },
      include: { mission: { include: { createdBy: true } } },
    });

    if (!submission) throw new Error('Submission not found');
    if (submission.status !== 'PENDING') throw new Error('Submission is already reviewed');
    if (submission.userId === session.id) {
      throw new Error('You cannot approve or reject your own submission');
    }

    const creatorExists = Boolean(submission.mission.createdById && submission.mission.createdBy);
    const isCreator = submission.mission.createdById === session.id;
    const isFallbackParent = !creatorExists && session.role === 'PARENT';
    if (!isCreator && !isFallbackParent) {
      throw new Error('Only the mission creator can review this submission');
    }

    const awardedPoints = status === 'APPROVED' ? submission.mission.points : null;

    await tx.missionSubmission.update({
      where: { id: submissionId },
      data: {
        status,
        reviewerNote: normalizeOptionalText(reviewerNote),
        reviewedById: session.id,
        reviewedAt: new Date(),
        awardedPoints,
      },
    });

    if (status === 'APPROVED' && awardedPoints !== null) {
      await tx.transaction.create({
        data: {
          userId: submission.userId,
          amount: awardedPoints,
          reason: `Mission approved: ${submission.mission.title}`,
          createdById: session.id,
        },
      });
      await tx.user.update({
        where: { id: submission.userId },
        data: {
          pointsBalance: { increment: awardedPoints },
        },
      });
    }
  });

  revalidateApp();
}

export async function getMyMissions() {
  const session = await requireSession();
  const todayKey = getMissionDateKey('DAILY');

  const missions = await prisma.mission.findMany({
    where: {
      isActive: true,
      isArchived: false,
      createdById: { not: session.id },
      OR: [{ assignedUserId: null }, { assignedUserId: session.id }],
    },
    include: {
      createdBy: true,
      assignedUser: true,
      category: { select: { id: true, slug: true, name: true } },
    },
    orderBy: [{ frequency: 'asc' }, { title: 'asc' }],
  });

  const submissions = await prisma.missionSubmission.findMany({
    where: { userId: session.id },
    include: { mission: true },
    orderBy: { submittedAt: 'desc' },
  });

  const missionCards = missions.map((mission) => {
    const dateKey = getMissionDateKey(mission.frequency, new Date(), mission.round);
    const relevant = submissions.filter(
      (submission) =>
        submission.missionId === mission.id &&
        submission.round === mission.round &&
        submission.dateKey === dateKey,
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
      completedAt: approved?.reviewedAt ?? approved?.submittedAt ?? null,
      latestSubmission: latest ?? null,
    };
  });

  const history = await attachAwardedPoints(session.id, submissions.slice(0, 20));

  return {
    todayKey,
    missions: missionCards,
    history,
  };
}

async function attachAwardedPoints<T extends {
  id: string;
  status: string;
  userId: string;
  reviewedAt: Date | null;
  reviewedById: string | null;
  awardedPoints: number | null;
  mission: { title: string; points: number };
}>(userId: string, submissions: T[]) {
  const needsLookup = submissions.some(
    (submission) => submission.status === 'APPROVED' && submission.awardedPoints == null,
  );

  const approvalTransactions = needsLookup
    ? await prisma.transaction.findMany({
        where: {
          userId,
          amount: { gt: 0 },
          reason: { startsWith: 'Mission approved:' },
        },
        orderBy: { timestamp: 'desc' },
      })
    : [];

  const unusedTransactions = [...approvalTransactions];

  return submissions.map((submission) => {
    if (submission.status !== 'APPROVED') {
      return { ...submission, awardedPoints: null };
    }
    if (submission.awardedPoints != null) {
      return submission;
    }

    const reviewedAtMs = submission.reviewedAt?.getTime() ?? null;
    const matchIndex = unusedTransactions.findIndex((transaction) => {
      if (submission.reviewedById && transaction.createdById !== submission.reviewedById) {
        return false;
      }
      if (reviewedAtMs == null) return false;
      return Math.abs(transaction.timestamp.getTime() - reviewedAtMs) <= 5000;
    });

    if (matchIndex >= 0) {
      const [matched] = unusedTransactions.splice(matchIndex, 1);
      return { ...submission, awardedPoints: matched.amount };
    }

    return { ...submission, awardedPoints: submission.mission.points };
  });
}

export async function submitMission(missionId: string, note?: string) {
  const session = await requireSession();

  const mission = await prisma.mission.findUnique({ where: { id: missionId } });
  if (!mission || !mission.isActive || mission.isArchived) {
    throw new Error('Mission is not available');
  }
  if (mission.createdById === session.id) {
    throw new Error('You cannot submit a mission you created');
  }
  if (mission.assignedUserId && mission.assignedUserId !== session.id) {
    throw new Error('This mission is not assigned to you');
  }

  const dateKey = getMissionDateKey(mission.frequency, new Date(), mission.round);

  await prisma.$transaction(async (tx) => {
    const blocking = await tx.missionSubmission.findFirst({
      where: {
        missionId: mission.id,
        userId: session.id,
        round: mission.round,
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
        userId: session.id,
        status: 'PENDING',
        note: normalizeOptionalText(note),
        dateKey,
        round: mission.round,
      },
    });
  });

  revalidateApp();
}
