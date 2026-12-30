export const MISSIONS_TAB_STORAGE_KEY = 'kidrewards.missions.tab';
export const COUPONS_TAB_STORAGE_KEY = 'kidrewards.coupons.tab';

export type MissionsTab = 'mine' | 'created';
export type CouponsTab = 'wallet' | 'created';

export type MissionBoardStatus = 'AVAILABLE' | 'PENDING' | 'COMPLETED';

export function parseMissionsTab(value: string | null | undefined): MissionsTab | null {
  if (value === 'mine' || value === 'created') return value;
  return null;
}

export function parseCouponsTab(value: string | null | undefined): CouponsTab | null {
  if (value === 'wallet' || value === 'created') return value;
  return null;
}

export function resolveMissionsTab(
  requested: string | null | undefined,
  canSeeCreated: boolean,
): MissionsTab {
  const parsed = parseMissionsTab(requested);
  if (parsed === 'created' && !canSeeCreated) return 'mine';
  return parsed ?? 'mine';
}

export function resolveCouponsTab(
  requested: string | null | undefined,
  canSeeCreated: boolean,
): CouponsTab {
  const parsed = parseCouponsTab(requested);
  if (parsed === 'created' && !canSeeCreated) return 'wallet';
  return parsed ?? 'wallet';
}

/** Missions I can still act on: available to submit, or waiting for approval. */
export function isActiveMyMission(status: MissionBoardStatus): boolean {
  return status === 'AVAILABLE' || status === 'PENDING';
}

export function countActiveMyMissions(
  missions: Array<{ status: MissionBoardStatus }>,
): number {
  return missions.filter((mission) => isActiveMyMission(mission.status)).length;
}

/** Created missions that are still switched on and not archived. */
export function isActiveCreatedMission(mission: {
  isActive: boolean;
  isArchived?: boolean;
}): boolean {
  return mission.isActive && !mission.isArchived;
}

export function countActiveCreatedMissions(
  missions: Array<{ isActive: boolean; isArchived?: boolean }>,
): number {
  return missions.filter((mission) => isActiveCreatedMission(mission)).length;
}

export function isCreatedByUser(
  createdById: string | null | undefined,
  userId: string,
): boolean {
  return createdById === userId;
}

export function isLegacyUnownedCreatedItem(
  createdById: string | null | undefined,
  role: string,
): boolean {
  return role === 'PARENT' && !createdById;
}

/**
 * Created tab: items this user created.
 * Parents also see legacy rows with no creator so the old catalog stays manageable.
 */
export function isVisibleCreatedItem(
  createdById: string | null | undefined,
  userId: string,
  role: string,
): boolean {
  return isCreatedByUser(createdById, userId) || isLegacyUnownedCreatedItem(createdById, role);
}

export function filterCreatedMissions<T extends { createdById: string | null }>(
  missions: T[],
  userId: string,
  role: string,
): T[] {
  return missions.filter((mission) => isVisibleCreatedItem(mission.createdById, userId, role));
}

export function rewardCreatorId(reward: {
  createdById?: string | null;
  proposedById?: string | null;
}): string | null {
  return reward.createdById ?? reward.proposedById ?? null;
}

export function filterCreatedRewards<
  T extends { createdById?: string | null; proposedById?: string | null },
>(rewards: T[], userId: string, role: string): T[] {
  return rewards.filter((reward) => isVisibleCreatedItem(rewardCreatorId(reward), userId, role));
}

export function isPendingCouponProposal(reward: {
  proposedById?: string | null;
  isActive: boolean;
}): boolean {
  return Boolean(reward.proposedById) && !reward.isActive;
}

/** Owned unused coupons sitting in the wallet, ready to tap Use. */
export function isWalletCouponReady(redemption: {
  status: string;
  usedAt: Date | string | null;
}): boolean {
  return (redemption.status === 'APPROVED' || redemption.status === 'PENDING') && !redemption.usedAt;
}

export function countReadyWalletCoupons(
  redemptions: Array<{ status: string; usedAt: Date | string | null }>,
): number {
  return redemptions.filter((redemption) => isWalletCouponReady(redemption)).length;
}

/** Created coupons that are enabled in the shop. Pending kid proposals are not active. */
export function isActiveCreatedCoupon(reward: {
  isActive: boolean;
  proposedById?: string | null;
}): boolean {
  return reward.isActive && !isPendingCouponProposal(reward);
}

export function countActiveCreatedCoupons(
  rewards: Array<{ isActive: boolean; proposedById?: string | null }>,
): number {
  return rewards.filter((reward) => isActiveCreatedCoupon(reward)).length;
}

export function countPendingApprovalsForCreatedMissions(
  pending: Array<{ missionId?: string; mission?: { id?: string } }>,
  createdMissionIds: Iterable<string>,
): number {
  const ids = createdMissionIds instanceof Set ? createdMissionIds : new Set(createdMissionIds);
  return pending.filter((submission) => {
    const missionId = submission.missionId ?? submission.mission?.id;
    return Boolean(missionId && ids.has(missionId));
  }).length;
}

export function canCreateMissions(): boolean {
  return true;
}

export function canCreateCoupons(role: string): boolean {
  return role === 'PARENT';
}

export function canSeeCreatedMissionsTab(): boolean {
  return canCreateMissions();
}

export function canSeeCreatedCouponsTab(role: string): boolean {
  return canCreateCoupons(role);
}
