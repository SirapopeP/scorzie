export type FamilyMemberRef = {
  id: string;
  role: string;
};

export function selectParentRecipientIds(
  members: FamilyMemberRef[],
  actorId: string,
): string[] {
  return members
    .filter((member) => member.role === 'PARENT' && member.id !== actorId)
    .map((member) => member.id);
}

export function selectMissionSubmittedRecipientIds(
  members: FamilyMemberRef[],
  actorId: string,
): string[] {
  return selectParentRecipientIds(members, actorId);
}

export function selectMissionApprovedRecipientIds(
  submitterId: string,
  actorId: string,
): string[] {
  return submitterId === actorId ? [] : [submitterId];
}

export function selectChildRewardRecipientIds(
  members: FamilyMemberRef[],
  actorId: string,
  actorRole: string,
): string[] {
  if (actorRole !== 'CHILD') {
    return [];
  }
  return selectParentRecipientIds(members, actorId);
}

export function selectCouponUsedRecipientIds(
  members: FamilyMemberRef[],
  actorId: string,
  rewardOwnerRole: string,
): string[] {
  if (rewardOwnerRole !== 'CHILD') {
    return [];
  }
  return selectParentRecipientIds(members, actorId);
}
