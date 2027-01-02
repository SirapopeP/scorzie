'use server';

import { requireSession } from './auth';
import { prisma } from './prisma';
import { revalidateApp } from './revalidate-app';
import { listOpenCabinetCards, loadCabinetState, requirePlayableCabinet } from './claw/cabinet';
import {
  acquireCabinetLock,
  heartbeatCabinetLock,
  readCabinetLock,
  releaseCabinetLock,
} from './claw/lock';
import {
  finishClawPlayForUser,
  loadActiveClawPlay,
  loadDollCollection,
  startClawPlayForUser,
} from './claw/play';
import type {
  ClawCabinetCard,
  ClawCabinetState,
  DollCollectionSummary,
  FinishClawPlayResult,
  StartClawPlayResult,
} from './claw/types';
import type { AcquiredCabinetLock, CabinetLockView } from './claw/lock';

export async function getOpenClawCabinets(): Promise<ClawCabinetCard[]> {
  const session = await requireSession();
  return prisma.$transaction((tx) => listOpenCabinetCards(tx, session.id));
}

export async function getClawCabinetState(cabinetId: string): Promise<ClawCabinetState> {
  await requireSession();
  return prisma.$transaction((tx) => requirePlayableCabinet(tx, cabinetId));
}

export async function getPlayableClawCabinetState(cabinetId: string): Promise<ClawCabinetState> {
  await requireSession();
  return prisma.$transaction((tx) => loadCabinetState(tx, cabinetId));
}

export async function getDollCollection(): Promise<DollCollectionSummary> {
  const session = await requireSession();
  return prisma.$transaction((tx) => loadDollCollection(tx, session.id));
}

export async function getActiveClawPlay(): Promise<{ id: string; cabinetId: string } | null> {
  const session = await requireSession();
  return prisma.$transaction((tx) => loadActiveClawPlay(tx, session.id));
}

export async function getActiveClawPlayId(): Promise<string | null> {
  const play = await getActiveClawPlay();
  return play?.id ?? null;
}

export async function getCabinetLock(cabinetId: string): Promise<CabinetLockView | null> {
  const session = await requireSession();
  return prisma.$transaction((tx) => readCabinetLock(tx, cabinetId, session.id));
}

export async function acquireClawCabinetLock(cabinetId: string): Promise<AcquiredCabinetLock> {
  const session = await requireSession();
  if (!cabinetId) throw new Error('Cabinet not found');
  const result = await prisma.$transaction((tx) => acquireCabinetLock(tx, cabinetId, session.id));
  revalidateApp();
  return result;
}

export async function heartbeatClawCabinetLock(
  cabinetId: string,
  token: string,
): Promise<AcquiredCabinetLock> {
  const session = await requireSession();
  return prisma.$transaction((tx) => heartbeatCabinetLock(tx, cabinetId, session.id, token));
}

export async function releaseClawCabinetLock(cabinetId: string, token: string): Promise<void> {
  const session = await requireSession();
  await prisma.$transaction((tx) => releaseCabinetLock(tx, cabinetId, session.id, token));
  revalidateApp();
}

export async function startClawPlay(cabinetId: string, lockToken: string): Promise<StartClawPlayResult> {
  const session = await requireSession();
  if (!cabinetId) {
    throw new Error('Cabinet not found');
  }
  const result = await prisma.$transaction((tx) =>
    startClawPlayForUser(tx, session.id, cabinetId, new Date(), lockToken),
  );
  revalidateApp();
  return result;
}

export async function finishClawPlay(
  playId: string,
  caughtSlotIndex: number | null,
  lockToken: string,
): Promise<FinishClawPlayResult> {
  const session = await requireSession();
  if (!playId) {
    throw new Error('Claw play not found');
  }
  const result = await prisma.$transaction((tx) =>
    finishClawPlayForUser(tx, session.id, playId, caughtSlotIndex, new Date(), lockToken),
  );
  revalidateApp();
  return result;
}
