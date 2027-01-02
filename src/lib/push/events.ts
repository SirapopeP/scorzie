import { prisma } from '../prisma';
import {
  buildCouponUsedPayload,
  buildDollTradeRequestedPayload,
  buildDollTradeResolvedPayload,
  buildMissionApprovedPayload,
  buildMissionSubmittedPayload,
  buildRewardRedeemedPayload,
} from './payloads';
import {
  selectCouponUsedRecipientIds,
  selectChildRewardRecipientIds,
  selectMissionApprovedRecipientIds,
  selectMissionSubmittedRecipientIds,
} from './recipients';
import { sendPushToUsers } from './send';

async function loadFamilyMembers() {
  return prisma.user.findMany({
    select: { id: true, role: true, name: true },
  });
}

export async function notifyMissionSubmitted(input: {
  actorId: string;
  actorName: string;
  missionTitle: string;
}): Promise<void> {
  const members = await loadFamilyMembers();
  const recipientIds = selectMissionSubmittedRecipientIds(members, input.actorId);
  await sendPushToUsers(recipientIds, (locale) =>
    buildMissionSubmittedPayload(locale, {
      childName: input.actorName,
      missionTitle: input.missionTitle,
    }),
  );
}

export async function notifyMissionApproved(input: {
  actorId: string;
  submitterId: string;
  submitterRole: string;
  points: number;
}): Promise<void> {
  const recipientIds = selectMissionApprovedRecipientIds(input.submitterId, input.actorId);
  await sendPushToUsers(recipientIds, (locale) =>
    buildMissionApprovedPayload(locale, {
      points: input.points,
      submitterRole: input.submitterRole,
    }),
  );
}

export async function notifyChildRewardRedeemed(input: {
  actorId: string;
  actorRole: string;
  actorName: string;
  rewardTitle: string;
  timeMinutes: number;
}): Promise<void> {
  const members = await loadFamilyMembers();
  const recipientIds = selectChildRewardRecipientIds(members, input.actorId, input.actorRole);
  await sendPushToUsers(recipientIds, (locale) =>
    buildRewardRedeemedPayload(locale, {
      childName: input.actorName,
      rewardTitle: input.rewardTitle,
      timeMinutes: input.timeMinutes,
    }),
  );
}

export async function notifyChildCouponUsed(input: {
  actorId: string;
  ownerName: string;
  ownerRole: string;
  rewardTitle: string;
  timeMinutes: number;
}): Promise<void> {
  const members = await loadFamilyMembers();
  const recipientIds = selectCouponUsedRecipientIds(members, input.actorId, input.ownerRole);
  await sendPushToUsers(recipientIds, (locale) =>
    buildCouponUsedPayload(locale, {
      childName: input.ownerName,
      rewardTitle: input.rewardTitle,
      timeMinutes: input.timeMinutes,
    }),
  );
}

export async function notifyDollTradeRequested(input: {
  recipientId: string;
  fromName: string;
}): Promise<void> {
  await sendPushToUsers([input.recipientId], (locale) =>
    buildDollTradeRequestedPayload(locale, {
      fromName: input.fromName,
      recipientId: input.recipientId,
    }),
  );
}

export async function notifyDollTradeResolved(input: {
  recipientId: string;
  actorName: string;
  accepted: boolean;
}): Promise<void> {
  await sendPushToUsers([input.recipientId], (locale) =>
    buildDollTradeResolvedPayload(locale, {
      actorName: input.actorName,
      accepted: input.accepted,
      recipientId: input.recipientId,
    }),
  );
}
