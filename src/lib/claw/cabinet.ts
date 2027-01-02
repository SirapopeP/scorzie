import type { Prisma } from '@prisma/client';
import {
  CLAW_CABINET_ID,
  CLAW_RESET_MS,
  CLAW_SLOT_COUNT,
  TEDDY_COLLECTION_ID,
} from './constants';
import { collectionHasPlayableModel, loadCollectionVariants, loadVariantMap, toCollectionModel } from './catalog';
import { rollCabinetDollIds } from './dolls';
import { clearExpiredCabinetLocks } from './lock';
import { DEFAULT_CABINET_ACCENT_COLOR, DEFAULT_CABINET_BODY_COLOR, normalizeHexColor } from './theme';
import type { ClawCabinetCard, ClawCabinetState } from './types';

type CabinetDb = Prisma.TransactionClient;

function nextResetAt(now: Date): Date {
  return new Date(now.getTime() + CLAW_RESET_MS);
}

export async function serializeCabinet(
  db: CabinetDb,
  cabinet: {
    id: string;
    nameEn: string;
    nameTh: string;
    playCost: number;
    isOpen: boolean;
    cycleId: string;
    resetAt: Date;
    resetsAt: Date;
    bodyColor?: string | null;
    accentColor?: string | null;
    collection: {
      id: string;
      nameEn: string;
      nameTh: string;
      modelKind: string;
      modelExt: string | null;
      colliderJson: string | null;
      sizeScale?: number | null;
      rotX?: number | null;
      rotY?: number | null;
      rotZ?: number | null;
      updatedAt: Date;
    };
    slots: Array<{ slotIndex: number; dollId: string; caught: boolean }>;
  },
): Promise<ClawCabinetState> {
  const variantMap = await loadVariantMap(
    db,
    cabinet.slots.map((slot) => slot.dollId),
  );

  const slots = [...cabinet.slots]
    .sort((left, right) => left.slotIndex - right.slotIndex)
    .flatMap((slot) => {
      const doll = variantMap.get(slot.dollId);
      if (!doll) return [];
      return [
        {
          slotIndex: slot.slotIndex,
          dollId: slot.dollId,
          caught: slot.caught,
          doll,
        },
      ];
    });

  return {
    id: cabinet.id,
    nameEn: cabinet.nameEn,
    nameTh: cabinet.nameTh,
    playCost: cabinet.playCost,
    isOpen: cabinet.isOpen,
    collection: toCollectionModel(cabinet.collection),
    cycleId: cabinet.cycleId,
    resetAt: cabinet.resetAt.toISOString(),
    resetsAt: cabinet.resetsAt.toISOString(),
    remainingCount: slots.filter((slot) => !slot.caught).length,
    slots,
    bodyColor: normalizeHexColor(cabinet.bodyColor, DEFAULT_CABINET_BODY_COLOR),
    accentColor: normalizeHexColor(cabinet.accentColor, DEFAULT_CABINET_ACCENT_COLOR),
  };
}

async function loadCabinetRecord(db: CabinetDb, cabinetId: string) {
  return db.clawCabinet.findUnique({
    where: { id: cabinetId },
    include: { collection: true },
  });
}

async function loadCabinetWithSlots(db: CabinetDb, cabinetId: string, cycleId?: string) {
  const cabinet = await loadCabinetRecord(db, cabinetId);
  if (!cabinet) return null;

  const slots = await db.clawCabinetSlot.findMany({
    where: {
      cabinetId: cabinet.id,
      cycleId: cycleId ?? cabinet.cycleId,
    },
    orderBy: { slotIndex: 'asc' },
    select: {
      slotIndex: true,
      dollId: true,
      caught: true,
    },
  });

  return { ...cabinet, slots };
}

export async function refillCabinet(
  db: CabinetDb,
  cabinetId: string,
  now: Date,
  random: () => number,
): Promise<ClawCabinetState> {
  const cabinet = await loadCabinetRecord(db, cabinetId);
  if (!cabinet) {
    throw new Error('Cabinet not found');
  }

  const variants = await loadCollectionVariants(db, cabinet.collectionId);
  if (variants.length === 0) {
    throw new Error('Collection has no doll variants');
  }

  const cycleId = crypto.randomUUID();
  const dollIds = rollCabinetDollIds(CLAW_SLOT_COUNT, random, variants);
  const resetAt = now;
  const resetsAt = nextResetAt(now);

  await db.clawCabinet.update({
    where: { id: cabinetId },
    data: {
      cycleId,
      resetAt,
      resetsAt,
    },
  });

  await db.clawCabinetSlot.createMany({
    data: dollIds.map((dollId, slotIndex) => ({
      cabinetId,
      cycleId,
      slotIndex,
      dollId,
      caught: false,
    })),
  });

  return serializeCabinet(db, {
    ...cabinet,
    cycleId,
    resetAt,
    resetsAt,
    slots: dollIds.map((dollId, slotIndex) => ({
      slotIndex,
      dollId,
      caught: false,
    })),
  });
}

export async function ensureCabinetReady(
  db: CabinetDb,
  cabinetId: string = CLAW_CABINET_ID,
  now: Date = new Date(),
  random: () => number = Math.random,
): Promise<ClawCabinetState> {
  let cabinet = await loadCabinetWithSlots(db, cabinetId);

  if (!cabinet && cabinetId === CLAW_CABINET_ID) {
    const collection = await db.dollCollection.findUnique({
      where: { id: TEDDY_COLLECTION_ID },
    });
    if (!collection) {
      throw new Error('Cabinet not found');
    }
    await db.clawCabinet.create({
      data: {
        id: CLAW_CABINET_ID,
        cycleId: 'pending',
        resetAt: now,
        resetsAt: nextResetAt(now),
        collectionId: TEDDY_COLLECTION_ID,
      },
    });
    cabinet = await loadCabinetWithSlots(db, cabinetId);
  }

  if (!cabinet) {
    throw new Error('Cabinet not found');
  }

  if (cabinet.archived) {
    throw new Error('Cabinet not found');
  }

  if (cabinet.slots.length !== CLAW_SLOT_COUNT) {
    return refillCabinet(db, cabinetId, now, random);
  }

  const empty = cabinet.slots.every((slot) => slot.caught);
  const expired = cabinet.resetsAt.getTime() <= now.getTime();
  if (empty || expired) {
    return refillCabinet(db, cabinetId, now, random);
  }

  return serializeCabinet(db, cabinet);
}

export async function loadCabinetState(
  db: CabinetDb,
  cabinetId: string = CLAW_CABINET_ID,
  now: Date = new Date(),
): Promise<ClawCabinetState> {
  return ensureCabinetReady(db, cabinetId, now);
}

export async function requirePlayableCabinet(
  db: CabinetDb,
  cabinetId: string,
  now: Date = new Date(),
): Promise<ClawCabinetState> {
  const record = await loadCabinetRecord(db, cabinetId);
  if (!record || record.archived) {
    throw new Error('Cabinet not found');
  }
  if (!record.isOpen) {
    throw new Error('Cabinet is closed');
  }
  if (!collectionHasPlayableModel(record.collection) || record.collection.archived) {
    throw new Error('Cabinet is closed');
  }
  return ensureCabinetReady(db, cabinetId, now);
}

export async function listOpenCabinetCards(
  db: CabinetDb,
  userId: string,
  now: Date = new Date(),
): Promise<ClawCabinetCard[]> {
  await clearExpiredCabinetLocks(db, now);

  const cabinets = await db.clawCabinet.findMany({
    where: { archived: false, isOpen: true },
    include: { collection: true, lock: { include: { user: { select: { name: true } } } } },
    orderBy: [{ displayOrder: 'asc' }, { nameEn: 'asc' }],
  });

  const cards: ClawCabinetCard[] = [];
  for (const cabinet of cabinets) {
    if (cabinet.collection.archived || !collectionHasPlayableModel(cabinet.collection)) {
      continue;
    }

    const state = await ensureCabinetReady(db, cabinet.id, now);
    const lock = cabinet.lock && cabinet.lock.expiresAt.getTime() > now.getTime() ? cabinet.lock : null;
    const variants = await loadCollectionVariants(db, cabinet.collectionId);
    const owned = await db.dollCatch.findMany({
      where: {
        userId,
        dollId: { in: variants.map((variant) => variant.id) },
      },
      select: { dollId: true },
      distinct: ['dollId'],
    });

    cards.push({
      id: state.id,
      nameEn: state.nameEn,
      nameTh: state.nameTh,
      playCost: state.playCost,
      remainingCount: state.remainingCount,
      resetsAt: state.resetsAt,
      ownedUnique: owned.length,
      catalogSize: variants.length,
      collection: state.collection,
      previewDoll: variants[0] ?? state.slots[0]!.doll,
      bodyColor: state.bodyColor,
      accentColor: state.accentColor,
      occupiedByName: lock && lock.userId !== userId ? lock.user.name : null,
      occupiedByYou: Boolean(lock && lock.userId === userId),
    });
  }

  return cards;
}
