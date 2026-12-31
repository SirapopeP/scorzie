'use server';

import { requireSession } from './auth';
import { prisma } from './prisma';
import { revalidateApp } from './revalidate-app';
import { listOpenCabinetCards, loadCabinetState, requirePlayableCabinet } from './claw/cabinet';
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

export async function startClawPlay(cabinetId: string): Promise<StartClawPlayResult> {
  const session = await requireSession();
  if (!cabinetId) {
    throw new Error('Cabinet not found');
  }
  const result = await prisma.$transaction((tx) => startClawPlayForUser(tx, session.id, cabinetId));
  revalidateApp();
  return result;
}

export async function finishClawPlay(
  playId: string,
  caughtSlotIndex: number | null,
): Promise<FinishClawPlayResult> {
  const session = await requireSession();
  if (!playId) {
    throw new Error('Claw play not found');
  }
  const result = await prisma.$transaction((tx) =>
    finishClawPlayForUser(tx, session.id, playId, caughtSlotIndex),
  );
  revalidateApp();
  return result;
}
