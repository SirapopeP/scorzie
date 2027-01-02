'use server';

import { prisma } from './prisma';
import { requireChild, requireParent, requireSession } from './auth';
import { hashPin, validatePin } from './pin';
import { getMissionDateKey } from './dates';
import { isColorMode, isThemeId } from './theme';
import { getActiveCategories, resolveCategoryId } from './categories';
import { attachAwardedPointsForUser } from './awarded-points-resolve';
import { namedUserSelect, publicUserSelect } from './public-user';
import { applyMyProfile } from './profile';
import type { ProfileUpdateInput } from './profile-validation';
import { loadManagedMissions, loadMyMissionBoard } from './mission-queries';
import { loadScopedRedemptions } from './redemption-queries';
import {
  redeemRewardForUser,
  undoRedemptionUse,
  markRedemptionUsedForActor,
} from './redemption-store';
import { decrementUserPointsIfEnough, incrementUserPoints } from './points';
import { revalidateApp } from './revalidate-app';
import { parseTimeBonusMinutes } from './time-pool';
import { createDefaultTimePool } from './time-pool-store';
import { missionApprovedReason } from './transaction-reasons';
import { schedulePushNotification } from './push/schedule';
import {
  notifyChildCouponUsed,
  notifyChildRewardRedeemed,
  notifyCouponAvailable,
  notifyMissionApproved,
  notifyMissionSubmitted,
} from './push/events';
import {
  audienceMemberIdsFromReward,
  defaultAudienceForChildProposal,
  defaultAudienceForParentCreate,
  defaultAudienceForProposalApproval,
  normalizeRewardAudience,
  rewardAudienceWhereForViewer,
  type RewardAudienceInput,
} from './reward-audience';
import {
  replaceRewardAudienceMembers,
  resolveRewardAudienceWrite,
} from './reward-audience-store';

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

  revalidateApp();
}

export async function updateMyProfile(data: ProfileUpdateInput) {
  const session = await requireSession();
  await applyMyProfile(session.id, data);
  revalidateApp();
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
      bio: true,
      avatarConfig: true,
    },
  }).then((users) =>
    users.map((user) => ({
      id: user.id,
      name: user.name,
      role: user.role,
      pointsBalance: user.pointsBalance,
      hasPin: Boolean(user.pin),
      bio: user.bio,
      avatarConfig: user.avatarConfig,
    })),
  );
}

export async function getFamilyMembers() {
  const session = await requireSession();
  const includePin = session.role === 'PARENT';
  const users = await prisma.user.findMany({
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      role: true,
      pointsBalance: true,
      pin: includePin,
      bio: true,
      avatarConfig: true,
    },
  });

  return users.map((user) => ({
    id: user.id,
    name: user.name,
    role: user.role,
    pointsBalance: user.pointsBalance,
    hasPin: includePin ? Boolean(user.pin) : false,
    bio: user.bio,
    avatarConfig: user.avatarConfig,
  }));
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

  await prisma.$transaction(async (tx) => {
    const member = await tx.user.create({
      data: {
        name,
        role: data.role,
        pin: pin ? await hashPin(pin) : null,
      },
    });
    await createDefaultTimePool(tx, member.id);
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
  const tag = await prisma.tag.create({ data: { name, type: data.type } });
  revalidateApp();
  return tag;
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

  const expectedTagType = data.amount > 0 ? 'EARN' : 'SPEND';
  let finalTagId = data.tagId;
  if (data.newTagName && !finalTagId) {
    const newTag = await createTag({ name: data.newTagName, type: expectedTagType });
    finalTagId = newTag.id;
  } else if (finalTagId) {
    const tag = await prisma.tag.findUnique({
      where: { id: finalTagId },
      select: { id: true, type: true },
    });
    if (!tag) throw new Error('Tag not found');
    if (tag.type !== expectedTagType) {
      throw new Error('Tag type does not match this points change');
    }
  }

  await prisma.$transaction(async (tx) => {
    if (data.amount < 0) {
      await decrementUserPointsIfEnough(tx, member.id, -data.amount);
    } else {
      await incrementUserPoints(tx, member.id, data.amount);
    }

    await tx.transaction.create({
      data: {
        userId: member.id,
        amount: data.amount,
        reason: normalizeOptionalText(data.reason),
        tagId: finalTagId,
        createdById: parent.id,
      },
    });
  });

  revalidateApp();
}

export async function getTransactions(userId?: string) {
  const session = await requireSession();
  const scopedUserId = session.role === 'PARENT' ? userId : session.id;

  return prisma.transaction.findMany({
    where: scopedUserId ? { userId: scopedUserId } : undefined,
    include: {
      tag: true,
      user: { select: publicUserSelect },
      createdBy: { select: namedUserSelect },
    },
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

const rewardAudienceInclude = {
  audienceMembers: {
    select: {
      userId: true,
      user: { select: { id: true, name: true, role: true, avatarConfig: true } },
    },
  },
} as const;

export async function getRewards(activeOnly = false) {
  const session = await requireSession();
  const onlyActive = session.role === 'PARENT' ? activeOnly : true;
  const shopWhere = onlyActive
    ? { isActive: true, ...rewardAudienceWhereForViewer(session) }
    : undefined;

  return prisma.reward.findMany({
    where: shopWhere,
    orderBy: { pointsCost: 'asc' },
    include: {
      proposedBy: { select: namedUserSelect },
      createdBy: { select: namedUserSelect },
      category: { select: { id: true, slug: true, name: true, defaultPoints: true } },
      ...rewardAudienceInclude,
    },
  });
}

export async function getChildCouponProposals() {
  const child = await requireChild();
  return prisma.reward.findMany({
    where: { proposedById: child.id },
    orderBy: { createdAt: 'desc' },
    include: {
      category: { select: { id: true, slug: true, name: true, defaultPoints: true } },
    },
  });
}

export async function createReward(data: {
  title: string;
  pointsCost: number;
  imageUrl?: string;
  categoryId?: string | null;
  timeMinutes?: number;
  audience?: string | null;
  audienceMemberIds?: string[] | null;
}) {
  const parent = await requireParent();
  const title = data.title.trim();
  if (!title) throw new Error('Title is required');
  if (!Number.isInteger(data.pointsCost) || data.pointsCost <= 0) {
    throw new Error('Points cost must be greater than 0');
  }

  const timeMinutes = parseTimeBonusMinutes(data.timeMinutes);
  const categoryId = await resolveCategoryId(data.categoryId, 'REWARD');
  const audienceWrite = await resolveRewardAudienceWrite(data, {
    audience: defaultAudienceForParentCreate(),
  });

  const created = await prisma.$transaction(async (tx) => {
    const reward = await tx.reward.create({
      data: {
        title,
        pointsCost: data.pointsCost,
        imageUrl: data.imageUrl,
        categoryId,
        timeMinutes,
        createdById: parent.id,
        audience: audienceWrite.audience,
      },
    });
    await replaceRewardAudienceMembers(
      tx,
      reward.id,
      audienceWrite.audience,
      audienceWrite.audienceMemberIds,
    );
    return reward;
  });
  revalidateApp();
  schedulePushNotification(() =>
    notifyCouponAvailable({
      actorId: parent.id,
      rewardId: created.id,
      rewardTitle: created.title,
    }),
  );
}

export async function updateReward(data: {
  id: string;
  title: string;
  pointsCost: number;
  categoryId?: string | null;
  timeMinutes?: number;
  audience?: string | null;
  audienceMemberIds?: string[] | null;
}) {
  await requireParent();
  if (!data.id?.trim()) throw new Error('Reward is required');

  const reward = await prisma.reward.findUnique({
    where: { id: data.id },
    include: { audienceMembers: { select: { userId: true } } },
  });
  if (!reward) throw new Error('Reward not found');

  const title = data.title.trim();
  if (!title) throw new Error('Title is required');
  if (!Number.isInteger(data.pointsCost) || data.pointsCost <= 0) {
    throw new Error('Points cost must be greater than 0');
  }

  const timeMinutes = parseTimeBonusMinutes(data.timeMinutes);
  const categoryId = await resolveCategoryId(data.categoryId, 'REWARD', reward.categoryId);
  const audienceWrite = await resolveRewardAudienceWrite(data, {
    audience: normalizeRewardAudience(reward.audience),
    audienceMemberIds: audienceMemberIdsFromReward(reward),
  });

  await prisma.$transaction(async (tx) => {
    await tx.reward.update({
      where: { id: reward.id },
      data: {
        title,
        pointsCost: data.pointsCost,
        categoryId,
        timeMinutes,
        audience: audienceWrite.audience,
      },
    });
    await replaceRewardAudienceMembers(
      tx,
      reward.id,
      audienceWrite.audience,
      audienceWrite.audienceMemberIds,
    );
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
  const audienceWrite = defaultAudienceForChildProposal(child.id);

  await prisma.$transaction(async (tx) => {
    const reward = await tx.reward.create({
      data: {
        title,
        pointsCost: data.pointsCost,
        isActive: false,
        proposedById: child.id,
        createdById: child.id,
        categoryId,
        audience: audienceWrite.audience,
      },
    });
    await replaceRewardAudienceMembers(
      tx,
      reward.id,
      audienceWrite.audience,
      audienceWrite.audienceMemberIds,
    );
  });
  revalidateApp();
}

export async function deleteReward(id: string) {
  await requireParent();
  const reward = await prisma.reward.findUnique({
    where: { id },
    select: { id: true, _count: { select: { redemptions: true } } },
  });
  if (!reward) throw new Error('Reward not found');
  if (reward._count.redemptions > 0) {
    throw new Error('This reward has history and cannot be deleted');
  }

  await prisma.reward.delete({ where: { id } });
  revalidateApp();
}

export async function rejectCouponProposal(id: string) {
  await requireParent();
  const reward = await prisma.reward.findUnique({
    where: { id },
    select: { id: true, proposedById: true, isActive: true, proposalRejected: true },
  });
  if (!reward) throw new Error('Reward not found');
  if (!reward.proposedById || reward.isActive || reward.proposalRejected) {
    throw new Error('Reward not found');
  }

  await prisma.reward.update({
    where: { id: reward.id },
    data: { proposalRejected: true, isActive: false },
  });
  revalidateApp();
}

export async function approveCouponProposal(
  id: string,
  audienceInput?: RewardAudienceInput,
) {
  const parent = await requireParent();
  const reward = await prisma.reward.findUnique({
    where: { id },
    include: { audienceMembers: { select: { userId: true } } },
  });
  if (!reward) throw new Error('Reward not found');
  if (!reward.proposedById || reward.isActive || reward.proposalRejected) {
    throw new Error('Reward not found');
  }

  const audienceWrite = await resolveRewardAudienceWrite(
    audienceInput,
    defaultAudienceForProposalApproval(reward.proposedById),
  );

  await prisma.$transaction(async (tx) => {
    await tx.reward.update({
      where: { id: reward.id },
      data: {
        isActive: true,
        audience: audienceWrite.audience,
      },
    });
    await replaceRewardAudienceMembers(
      tx,
      reward.id,
      audienceWrite.audience,
      audienceWrite.audienceMemberIds,
    );
  });
  revalidateApp();
  schedulePushNotification(() =>
    notifyCouponAvailable({
      actorId: parent.id,
      rewardId: reward.id,
      rewardTitle: reward.title,
    }),
  );
}

export async function toggleRewardActive(id: string, isActive: boolean) {
  const parent = await requireParent();
  const reward = await prisma.reward.findUnique({
    where: { id },
    select: { id: true, title: true, isActive: true, proposedById: true, proposalRejected: true },
  });
  if (!reward) throw new Error('Reward not found');

  if (isActive && reward.proposedById && !reward.isActive && !reward.proposalRejected) {
    await approveCouponProposal(id);
    return;
  }

  await prisma.reward.update({
    where: { id },
    data: { isActive },
  });
  revalidateApp();

  if (isActive && !reward.isActive) {
    schedulePushNotification(() =>
      notifyCouponAvailable({
        actorId: parent.id,
        rewardId: reward.id,
        rewardTitle: reward.title,
      }),
    );
  }
}

// --- Redemptions ---
export async function requestRedemption(rewardId: string) {
  const session = await requireSession();
  const redeemed = await redeemRewardForUser(session.id, rewardId);

  revalidateApp();

  if (session.role === 'CHILD') {
    schedulePushNotification(() =>
      notifyChildRewardRedeemed({
        actorId: session.id,
        actorRole: session.role,
        actorName: session.name,
        rewardTitle: redeemed.rewardTitle,
        timeMinutes: redeemed.timeMinutes,
      }),
    );
  }

  return redeemed;
}

export async function markRedemptionUsed(id: string) {
  const session = await requireSession();
  const usedDetails = await markRedemptionUsedForActor(
    { id: session.id, role: session.role },
    id,
  );

  revalidateApp();
  schedulePushNotification(() =>
    notifyChildCouponUsed({
      actorId: session.id,
      ownerName: usedDetails.ownerName,
      ownerRole: usedDetails.ownerRole,
      rewardTitle: usedDetails.rewardTitle,
      timeMinutes: usedDetails.addedMinutes,
    }),
  );
  return { addedMinutes: usedDetails.addedMinutes };
}

export async function undoRedemptionUsed(id: string) {
  await requireParent();
  await undoRedemptionUse(id);
  revalidateApp();
}

export async function getRedemptions(userId?: string) {
  const session = await requireSession();
  const scopedUserId = session.role === 'PARENT' ? userId : session.id;
  return loadScopedRedemptions(scopedUserId);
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
  mission: { id: string; createdById: string | null; categoryId: string | null; frequency: string },
  data: MissionDetailsInput,
  extra?: { isActive?: boolean },
) {
  const details = parseMissionDetails(data);
  await assertAssignableUser(details.assignedUserId, mission.createdById);
  const categoryId = await resolveCategoryId(details.categoryId, 'MISSION', mission.categoryId);

  if (extra?.isActive !== undefined && typeof extra.isActive !== 'boolean') {
    throw new Error('Active status must be true or false');
  }

  if (details.frequency !== mission.frequency) {
    const submissionCount = await prisma.missionSubmission.count({
      where: { missionId: mission.id },
    });
    if (submissionCount > 0) {
      throw new Error('Mission frequency cannot be changed after submissions exist');
    }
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
  const missions = await loadManagedMissions(session);

  return missions.map(({ submissions, frequencyLocked, ...mission }) => ({
    ...mission,
    canReopen: canReopenMission(session, { ...mission, submissions }),
    frequencyLocked,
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

  await prisma.$transaction(async (tx) => {
    const mission = await tx.mission.findUnique({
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

    const pendingCount = await tx.missionSubmission.count({
      where: { missionId: mission.id, round: mission.round, status: 'PENDING' },
    });
    if (pendingCount > 0) {
      throw new Error('This mission is waiting for approval');
    }

    const reopened = await tx.mission.updateMany({
      where: {
        id: mission.id,
        round: mission.round,
        isActive: true,
        isArchived: false,
        frequency: 'ONE_TIME',
      },
      data: {
        round: mission.round + 1,
        reopenedAt: new Date(),
      },
    });
    if (reopened.count !== 1) {
      throw new Error('Only completed one-time missions can be re-opened');
    }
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
    include: {
      mission: { include: { createdBy: { select: namedUserSelect } } },
      user: { select: namedUserSelect },
    },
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

    const reviewed = await tx.missionSubmission.updateMany({
      where: { id: submissionId, status: 'PENDING' },
      data: {
        status,
        reviewerNote: normalizeOptionalText(reviewerNote),
        reviewedById: session.id,
        reviewedAt: new Date(),
        awardedPoints,
      },
    });
    if (reviewed.count !== 1) {
      throw new Error('Submission is already reviewed');
    }

    if (status === 'APPROVED' && awardedPoints !== null) {
      await tx.transaction.create({
        data: {
          userId: submission.userId,
          amount: awardedPoints,
          reason: missionApprovedReason(submission.mission.title),
          createdById: session.id,
        },
      });
      await incrementUserPoints(tx, submission.userId, awardedPoints);
    }
  });

  revalidateApp();

  if (status === 'APPROVED') {
    schedulePushNotification(async () => {
      const submission = await prisma.missionSubmission.findUnique({
        where: { id: submissionId },
        select: {
          userId: true,
          awardedPoints: true,
          user: { select: { role: true } },
          mission: { select: { points: true } },
        },
      });
      if (!submission) return;
      await notifyMissionApproved({
        actorId: session.id,
        submitterId: submission.userId,
        submitterRole: submission.user.role,
        points: submission.awardedPoints ?? submission.mission.points,
      });
    });
  }
}

export async function getMyMissions() {
  const session = await requireSession();
  const todayKey = getMissionDateKey('DAILY');
  const { missions, currentSubmissions, history } = await loadMyMissionBoard(session.id);

  const missionCards = missions.map((mission) => {
    const dateKey = getMissionDateKey(mission.frequency, new Date(), mission.round);
    const relevant = currentSubmissions.filter(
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

  return {
    todayKey,
    missions: missionCards,
    history: await attachAwardedPointsForUser(session.id, history),
  };
}

export async function submitMission(missionId: string, note?: string) {
  const session = await requireSession();

  await prisma.$transaction(async (tx) => {
    const mission = await tx.mission.findUnique({ where: { id: missionId } });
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

    const submissionId = crypto.randomUUID();
    const inserted = await tx.$executeRaw`
      INSERT INTO "MissionSubmission" (
        "id", "missionId", "userId", "status", "note", "reviewedById", "reviewedAt",
        "submittedAt", "awardedPoints", "round", "dateKey"
      )
      SELECT
        ${submissionId},
        ${mission.id},
        ${session.id},
        ${'PENDING'},
        ${normalizeOptionalText(note)},
        NULL,
        NULL,
        ${new Date()},
        NULL,
        ${mission.round},
        ${dateKey}
      WHERE NOT EXISTS (
        SELECT 1 FROM "MissionSubmission"
        WHERE "missionId" = ${mission.id}
          AND "userId" = ${session.id}
          AND "round" = ${mission.round}
          AND "dateKey" = ${dateKey}
          AND "status" IN (${'PENDING'}, ${'APPROVED'})
      )
    `;

    if (inserted === 0) {
      const raced = await tx.missionSubmission.findFirst({
        where: {
          missionId: mission.id,
          userId: session.id,
          round: mission.round,
          dateKey,
          status: { in: ['PENDING', 'APPROVED'] },
        },
      });
      if (raced?.status === 'APPROVED') {
        throw new Error(
          mission.frequency === 'DAILY'
            ? 'This mission is already completed today'
            : 'This mission is already completed',
        );
      }
      throw new Error('This mission is already waiting for approval');
    }
  });

  revalidateApp();

  schedulePushNotification(async () => {
    const mission = await prisma.mission.findUnique({
      where: { id: missionId },
      select: { title: true },
    });
    if (!mission) return;
    await notifyMissionSubmitted({
      actorId: session.id,
      actorName: session.name,
      missionTitle: mission.title,
    });
  });
}
