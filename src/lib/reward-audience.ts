export const REWARD_AUDIENCES = ['EVERYONE', 'ALL_CHILDREN', 'ALL_PARENTS', 'SPECIFIC'] as const;

export type RewardAudience = (typeof REWARD_AUDIENCES)[number];

export type RewardAudienceViewer = {
  id: string;
  role: string;
};

export type RewardAudienceTarget = {
  audience?: string | null;
  audienceMembers?: Array<{ userId: string }>;
};

export type RewardAudienceInput = {
  audience?: string | null;
  audienceMemberIds?: string[] | null;
};

export function isRewardAudience(value: unknown): value is RewardAudience {
  return typeof value === 'string' && (REWARD_AUDIENCES as readonly string[]).includes(value);
}

export function normalizeRewardAudience(value: string | null | undefined): RewardAudience {
  return isRewardAudience(value) ? value : 'EVERYONE';
}

/** Parent-created shop coupons default to every child, including children added later. */
export function defaultAudienceForParentCreate(): RewardAudience {
  return 'ALL_CHILDREN';
}

/**
 * Child proposals stay aimed at the proposing child until a parent changes the audience.
 * Children cannot pick a different audience while proposing.
 */
export function defaultAudienceForChildProposal(childId: string): {
  audience: RewardAudience;
  audienceMemberIds: string[];
} {
  return { audience: 'SPECIFIC', audienceMemberIds: [childId] };
}

export function defaultAudienceForProposalApproval(proposedById: string | null | undefined): {
  audience: RewardAudience;
  audienceMemberIds: string[];
} {
  if (proposedById) {
    return defaultAudienceForChildProposal(proposedById);
  }
  return { audience: defaultAudienceForParentCreate(), audienceMemberIds: [] };
}

export function isRewardVisibleToViewer(
  reward: RewardAudienceTarget,
  viewer: RewardAudienceViewer,
): boolean {
  const audience = normalizeRewardAudience(reward.audience);
  if (audience === 'EVERYONE') return true;
  if (audience === 'ALL_CHILDREN') return viewer.role === 'CHILD';
  if (audience === 'ALL_PARENTS') return viewer.role === 'PARENT';
  return (reward.audienceMembers ?? []).some((member) => member.userId === viewer.id);
}

export function rewardAudienceWhereForViewer(viewer: RewardAudienceViewer) {
  const roleAudience: RewardAudience = viewer.role === 'CHILD' ? 'ALL_CHILDREN' : 'ALL_PARENTS';
  return {
    OR: [
      { audience: 'EVERYONE' },
      { audience: roleAudience },
      {
        audience: 'SPECIFIC',
        audienceMembers: { some: { userId: viewer.id } },
      },
    ],
  };
}

export function uniqueAudienceMemberIds(memberIds: string[] | null | undefined): string[] {
  if (!memberIds) return [];
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const raw of memberIds) {
    const id = raw.trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    unique.push(id);
  }
  return unique;
}

export function parseRewardAudienceInput(
  input: RewardAudienceInput | null | undefined,
  fallback: { audience: RewardAudience; audienceMemberIds?: string[] },
): { audience: RewardAudience; audienceMemberIds: string[] } {
  const audience = input?.audience == null || input.audience === ''
    ? fallback.audience
    : input.audience;
  if (!isRewardAudience(audience)) {
    throw new Error('Invalid coupon audience');
  }

  const audienceMemberIds =
    audience === 'SPECIFIC'
      ? uniqueAudienceMemberIds(input?.audienceMemberIds ?? fallback.audienceMemberIds)
      : [];

  if (audience === 'SPECIFIC' && audienceMemberIds.length === 0) {
    throw new Error('Pick at least one family member for this coupon');
  }

  return { audience, audienceMemberIds };
}

export function audienceMemberIdsFromReward(reward: {
  audience?: string | null;
  audienceMembers?: Array<{ userId: string }>;
}): string[] {
  if (normalizeRewardAudience(reward.audience) !== 'SPECIFIC') return [];
  return uniqueAudienceMemberIds((reward.audienceMembers ?? []).map((member) => member.userId));
}
