'use server';

import { requireSession } from './auth';
import { prisma } from './prisma';
import { revalidateApp } from './revalidate-app';
import { loadCabinetState } from './claw/cabinet';
import {
  finishClawPlayForUser,
  loadActiveClawPlayId,
  loadDollCollection,
  startClawPlayForUser,
} from './claw/play';
import type {
  ClawCabinetState,
  DollCollectionSummary,
  FinishClawPlayResult,
  StartClawPlayResult,
} from './claw/types';

export async function getClawCabinetState(): Promise<ClawCabinetState> {
  await requireSession();
  return prisma.$transaction((tx) => loadCabinetState(tx));
}

export async function getDollCollection(): Promise<DollCollectionSummary> {
  const session = await requireSession();
  return prisma.$transaction((tx) => loadDollCollection(tx, session.id));
}

export async function getActiveClawPlayId(): Promise<string | null> {
  const session = await requireSession();
  return prisma.$transaction((tx) => loadActiveClawPlayId(tx, session.id));
}

export async function startClawPlay(): Promise<StartClawPlayResult> {
  const session = await requireSession();
  const result = await prisma.$transaction((tx) => startClawPlayForUser(tx, session.id));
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
