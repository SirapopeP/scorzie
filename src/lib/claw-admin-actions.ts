'use server';

import { requireParent } from './auth';
import { prisma } from './prisma';
import { revalidateApp } from './revalidate-app';
import {
  archiveCabinet,
  archiveCollection,
  createCabinet,
  listAdminCabinets,
  listAdminCollections,
  renameCollection,
  updateCabinet,
  updateCollectionFit,
} from './claw/admin';
import { forceReleaseCabinetLock } from './claw/lock';
import type { DollCollider } from './claw/collider';
import type { DollFit } from './claw/fit';
import type { AdminCabinetRow, AdminCollectionRow } from './claw/types';

export async function getAdminMinigameState(): Promise<{
  collections: AdminCollectionRow[];
  cabinets: AdminCabinetRow[];
}> {
  await requireParent();
  return prisma.$transaction(async (tx) => ({
    collections: await listAdminCollections(tx),
    cabinets: await listAdminCabinets(tx),
  }));
}

export async function renameDollCollection(
  collectionId: string,
  nameEn: string,
  nameTh: string,
): Promise<void> {
  await requireParent();
  await prisma.$transaction((tx) => renameCollection(tx, collectionId, nameEn, nameTh));
  revalidateApp();
}

export async function archiveDollCollection(collectionId: string): Promise<void> {
  await requireParent();
  await prisma.$transaction((tx) => archiveCollection(tx, collectionId));
  revalidateApp();
}

export async function createClawCabinet(input: {
  nameEn: string;
  nameTh: string;
  collectionId: string;
  playCost: number;
  isOpen: boolean;
  displayOrder?: number;
  bodyColor?: string;
  accentColor?: string;
}): Promise<void> {
  await requireParent();
  await prisma.$transaction((tx) => createCabinet(tx, input));
  revalidateApp();
}

export async function updateClawCabinet(
  cabinetId: string,
  input: {
    nameEn: string;
    nameTh: string;
    collectionId: string;
    playCost: number;
    isOpen: boolean;
    displayOrder?: number;
    bodyColor?: string;
    accentColor?: string;
  },
): Promise<void> {
  await requireParent();
  await prisma.$transaction((tx) => updateCabinet(tx, cabinetId, input));
  revalidateApp();
}

export async function archiveClawCabinet(cabinetId: string): Promise<void> {
  await requireParent();
  await prisma.$transaction((tx) => archiveCabinet(tx, cabinetId));
  revalidateApp();
}

export async function saveDollCollectionFit(
  collectionId: string,
  fit: DollFit,
  collider?: Partial<DollCollider> | null,
): Promise<void> {
  await requireParent();
  await prisma.$transaction((tx) => updateCollectionFit(tx, collectionId, { ...fit, collider }));
  revalidateApp();
}

export async function forceReleaseClawCabinet(cabinetId: string): Promise<void> {
  await requireParent();
  await prisma.$transaction((tx) => forceReleaseCabinetLock(tx, cabinetId));
  revalidateApp();
}
