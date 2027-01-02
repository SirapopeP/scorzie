'use server';

import { requireSession } from './auth';
import { prisma } from './prisma';
import { revalidateApp } from './revalidate-app';
import { schedulePushNotification } from './push/schedule';
import { notifyDollTradeRequested, notifyDollTradeResolved } from './push/events';
import {
  acceptDollTradeForUser,
  cancelDollTradeForUser,
  countIncomingPendingTrades,
  createDollTradeForUser,
  listOwnedCatchOptions,
  loadCatchForTradeTarget,
  loadDollTradesForUser,
  rejectDollTradeForUser,
  type DollTradeView,
  type OwnedCatchOption,
} from './doll-trade';
import { loadDollCollection } from './claw/play';
import type { DollCollectionSummary } from './claw/types';

export async function getIncomingPendingTradeCount(): Promise<number> {
  const session = await requireSession();
  return prisma.$transaction((tx) => countIncomingPendingTrades(tx, session.id));
}

export async function getMyDollTrades(): Promise<DollTradeView[]> {
  const session = await requireSession();
  return prisma.$transaction((tx) => loadDollTradesForUser(tx, session.id));
}

export async function familyMemberExists(userId: string): Promise<boolean> {
  await requireSession();
  const member = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });
  return Boolean(member);
}

export async function getFamilyMemberProfile(userId: string): Promise<{
  member: {
    id: string;
    name: string;
    role: string;
    bio: string | null;
    avatarConfig: string | null;
    pointsBalance: number;
  };
  collection: DollCollectionSummary;
  isSelf: boolean;
  viewerCollection: DollCollectionSummary;
}> {
  const session = await requireSession();
  const member = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      role: true,
      bio: true,
      avatarConfig: true,
      pointsBalance: true,
    },
  });
  if (!member) throw new Error('Family member not found');

  const [collection, viewerCollection] = await Promise.all([
    prisma.$transaction((tx) => loadDollCollection(tx, member.id)),
    prisma.$transaction((tx) => loadDollCollection(tx, session.id)),
  ]);

  return {
    member,
    collection,
    isSelf: session.id === member.id,
    viewerCollection,
  };
}

export async function getTradeOfferOptions(input: {
  counterpartId: string;
  dollId?: string;
}): Promise<OwnedCatchOption[]> {
  const session = await requireSession();
  if (session.id === input.counterpartId) {
    throw new Error('You cannot trade with yourself');
  }
  const counterpart = await prisma.user.findUnique({
    where: { id: input.counterpartId },
    select: { id: true },
  });
  if (!counterpart) throw new Error('Family member not found');

  return prisma.$transaction((tx) =>
    listOwnedCatchOptions(tx, session.id, input.counterpartId, input.dollId),
  );
}

export async function getRequestedCatchForDoll(input: {
  ownerId: string;
  dollId: string;
}): Promise<{ catchId: string; dollId: string } | null> {
  await requireSession();
  return prisma.$transaction((tx) => loadCatchForTradeTarget(tx, input.ownerId, input.dollId));
}

export async function getMemberOwnedCatchOptions(ownerId: string): Promise<OwnedCatchOption[]> {
  const session = await requireSession();
  const owner = await prisma.user.findUnique({
    where: { id: ownerId },
    select: { id: true },
  });
  if (!owner) throw new Error('Family member not found');
  return prisma.$transaction((tx) => listOwnedCatchOptions(tx, ownerId, session.id));
}

export async function createDollTrade(input: {
  toUserId: string;
  offeredCatchId: string;
  requestedCatchId?: string | null;
}): Promise<void> {
  const session = await requireSession();
  const trade = await prisma.$transaction((tx) => createDollTradeForUser(tx, session.id, input));
  const toUser = await prisma.user.findUnique({
    where: { id: trade.toUserId },
    select: { id: true, name: true },
  });
  revalidateApp();
  if (toUser) {
    schedulePushNotification(() =>
      notifyDollTradeRequested({
        recipientId: toUser.id,
        fromName: session.name,
      }),
    );
  }
}

export async function acceptDollTrade(tradeId: string): Promise<void> {
  const session = await requireSession();
  const trade = await prisma.$transaction((tx) =>
    acceptDollTradeForUser(tx, session.id, tradeId, new Date()),
  );
  revalidateApp();
  schedulePushNotification(() =>
    notifyDollTradeResolved({
      recipientId: trade.fromUserId,
      actorName: session.name,
      accepted: true,
    }),
  );
}

export async function rejectDollTrade(tradeId: string): Promise<void> {
  const session = await requireSession();
  const trade = await prisma.$transaction((tx) =>
    rejectDollTradeForUser(tx, session.id, tradeId, new Date()),
  );
  revalidateApp();
  schedulePushNotification(() =>
    notifyDollTradeResolved({
      recipientId: trade.fromUserId,
      actorName: session.name,
      accepted: false,
    }),
  );
}

export async function cancelDollTrade(tradeId: string): Promise<void> {
  const session = await requireSession();
  await prisma.$transaction((tx) => cancelDollTradeForUser(tx, session.id, tradeId, new Date()));
  revalidateApp();
}
