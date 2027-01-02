import type { Prisma } from '@prisma/client';
import { decrementUserPointsIfEnough } from '../points';
import { CLAW_PLAY_REASON } from '../transaction-reasons';
import {
  ensureCabinetReady,
  requirePlayableCabinet,
  serializeCabinet,
} from './cabinet';
import { loadCollectionVariants, requireVariant, toCollectionModel } from './catalog';
import {
  CLAW_CABINET_ID,
  CLAW_PLAY_ACTIVE,
  CLAW_PLAY_FINISHED,
  CLAW_SLOT_COUNT,
} from './constants';
import { requireCabinetLock } from './lock';
import type { DollDefinition } from './dolls';
import type {
  CaughtDollResult,
  ClawCollectionModel,
  DollCollectionEntry,
  DollCollectionGroup,
  DollCollectionSummary,
  FinishClawPlayResult,
  StartClawPlayResult,
} from './types';

type PlayDb = Prisma.TransactionClient;

async function readPointsBalance(db: PlayDb, userId: string): Promise<number> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { pointsBalance: true },
  });
  if (!user) throw new Error('Family member not found');
  return user.pointsBalance;
}

async function ownedCountForDoll(db: PlayDb, userId: string, dollId: string): Promise<number> {
  return db.dollCatch.count({
    where: { userId, dollId },
  });
}

async function collectionForDoll(db: PlayDb, dollId: string): Promise<ClawCollectionModel> {
  const variant = await db.dollVariant.findUnique({
    where: { id: dollId },
    include: { collection: true },
  });
  if (!variant) throw new Error('Unknown doll');
  return toCollectionModel(variant.collection);
}

async function toCaughtDoll(
  db: PlayDb,
  dollId: string,
  isNew: boolean,
  ownedCount: number,
): Promise<CaughtDollResult> {
  const doll = await requireVariant(db, dollId);
  return {
    dollId: doll.id,
    nameEn: doll.nameEn,
    nameTh: doll.nameTh,
    rarity: doll.rarity,
    color: doll.color,
    isNew,
    ownedCount,
    collection: await collectionForDoll(db, dollId),
    doll,
  };
}

export async function startClawPlayForUser(
  db: PlayDb,
  userId: string,
  cabinetId: string = CLAW_CABINET_ID,
  now: Date = new Date(),
  lockToken?: string | null,
): Promise<StartClawPlayResult> {
  const activePlay = await db.clawPlay.findFirst({
    where: { userId, status: CLAW_PLAY_ACTIVE },
    orderBy: { startedAt: 'desc' },
  });

  if (activePlay) {
    if (activePlay.cabinetId !== cabinetId) {
      throw new Error('Finish your current claw play first');
    }
    await requireCabinetLock(db, cabinetId, userId, lockToken, now);
    const cabinet = await ensureCabinetReady(db, activePlay.cabinetId, now);
    return {
      playId: activePlay.id,
      resumed: true,
      pointsBalance: await readPointsBalance(db, userId),
      cabinet,
    };
  }

  const cabinet = await requirePlayableCabinet(db, cabinetId, now);
  await requireCabinetLock(db, cabinetId, userId, lockToken, now);
  const playCost = cabinet.playCost;
  if (!Number.isInteger(playCost) || playCost < 1) {
    throw new Error('Play cost must be at least 1');
  }

  await decrementUserPointsIfEnough(db, userId, playCost);

  await db.transaction.create({
    data: {
      userId,
      createdById: userId,
      amount: -playCost,
      reason: CLAW_PLAY_REASON,
    },
  });

  const play = await db.clawPlay.create({
    data: {
      userId,
      cabinetId: cabinet.id,
      cycleId: cabinet.cycleId,
      status: CLAW_PLAY_ACTIVE,
      playCost,
      startedAt: now,
    },
  });

  return {
    playId: play.id,
    resumed: false,
    pointsBalance: await readPointsBalance(db, userId),
    cabinet,
  };
}

export async function finishClawPlayForUser(
  db: PlayDb,
  userId: string,
  playId: string,
  caughtSlotIndex: number | null,
  now: Date = new Date(),
  lockToken?: string | null,
): Promise<FinishClawPlayResult> {
  const play = await db.clawPlay.findUnique({
    where: { id: playId },
  });

  if (!play || play.userId !== userId) {
    throw new Error('Claw play not found');
  }

  if (play.status === CLAW_PLAY_FINISHED) {
    const cabinet = await ensureCabinetReady(db, play.cabinetId, now);
    const ownedCount = play.caughtDollId
      ? await ownedCountForDoll(db, userId, play.caughtDollId)
      : 0;
    return {
      playId: play.id,
      caught: play.caughtDollId
        ? await toCaughtDoll(db, play.caughtDollId, ownedCount === 1, ownedCount)
        : null,
      cabinet,
      cabinetReset: false,
    };
  }

  if (play.status !== CLAW_PLAY_ACTIVE) {
    throw new Error('Claw play is already finished');
  }

  await requireCabinetLock(db, play.cabinetId, userId, lockToken, now);

  let cabinet = await ensureCabinetReady(db, play.cabinetId, now);
  let caught: CaughtDollResult | null = null;
  let cabinetReset = false;

  if (caughtSlotIndex != null) {
    if (!Number.isInteger(caughtSlotIndex) || caughtSlotIndex < 0 || caughtSlotIndex >= CLAW_SLOT_COUNT) {
      throw new Error('Invalid claw slot');
    }

    if (play.cycleId === cabinet.cycleId) {
      const slot = await db.clawCabinetSlot.findUnique({
        where: {
          cabinetId_cycleId_slotIndex: {
            cabinetId: play.cabinetId,
            cycleId: play.cycleId,
            slotIndex: caughtSlotIndex,
          },
        },
      });

      if (!slot) throw new Error('Invalid claw slot');
      if (slot.caught) throw new Error('That doll is already caught');

      const previousCount = await ownedCountForDoll(db, userId, slot.dollId);

      await db.clawCabinetSlot.update({
        where: { id: slot.id },
        data: {
          caught: true,
          caughtAt: now,
          caughtById: userId,
        },
      });

      await db.dollCatch.create({
        data: {
          userId,
          dollId: slot.dollId,
          playId: play.id,
          caughtAt: now,
        },
      });

      caught = await toCaughtDoll(db, slot.dollId, previousCount === 0, previousCount + 1);

      const remaining = await db.clawCabinetSlot.count({
        where: {
          cabinetId: play.cabinetId,
          cycleId: play.cycleId,
          caught: false,
        },
      });

      if (remaining === 0) {
        cabinet = await ensureCabinetReady(db, play.cabinetId, now);
        cabinetReset = true;
      } else {
        const refreshed = await db.clawCabinet.findUnique({
          where: { id: play.cabinetId },
          include: { collection: true },
        });
        const slots = await db.clawCabinetSlot.findMany({
          where: { cabinetId: play.cabinetId, cycleId: play.cycleId },
          orderBy: { slotIndex: 'asc' },
          select: { slotIndex: true, dollId: true, caught: true },
        });
        if (refreshed) {
          cabinet = await serializeCabinet(db, { ...refreshed, slots });
        }
      }
    }
  }

  await db.clawPlay.update({
    where: { id: play.id },
    data: {
      status: CLAW_PLAY_FINISHED,
      caughtSlotIndex: caught ? caughtSlotIndex : null,
      caughtDollId: caught?.dollId ?? null,
      finishedAt: now,
    },
  });

  return {
    playId: play.id,
    caught,
    cabinet,
    cabinetReset,
  };
}

export async function loadActiveClawPlay(
  db: PlayDb,
  userId: string,
): Promise<{ id: string; cabinetId: string } | null> {
  const play = await db.clawPlay.findFirst({
    where: { userId, status: CLAW_PLAY_ACTIVE },
    orderBy: { startedAt: 'desc' },
    select: { id: true, cabinetId: true },
  });
  return play;
}

export async function loadActiveClawPlayId(
  db: PlayDb,
  userId: string,
): Promise<string | null> {
  const play = await loadActiveClawPlay(db, userId);
  return play?.id ?? null;
}

function toCollectionEntry(
  doll: DollDefinition,
  collectionId: string,
  owned:
    | { count: number; firstCaughtAt: Date; lastCaughtAt: Date }
    | undefined,
): DollCollectionEntry {
  return {
    dollId: doll.id,
    collectionId,
    nameEn: doll.nameEn,
    nameTh: doll.nameTh,
    rarity: doll.rarity,
    color: doll.color,
    metalness: doll.metalness,
    roughness: doll.roughness,
    emissive: doll.emissive,
    emissiveIntensity: doll.emissiveIntensity,
    ownedCount: owned?.count ?? 0,
    firstCaughtAt: owned?.firstCaughtAt.toISOString() ?? null,
    lastCaughtAt: owned?.lastCaughtAt.toISOString() ?? null,
    doll,
  };
}

export async function loadDollCollection(
  db: PlayDb,
  userId: string,
): Promise<DollCollectionSummary> {
  const catches = await db.dollCatch.findMany({
    where: { userId },
    select: {
      dollId: true,
      caughtAt: true,
    },
    orderBy: { caughtAt: 'asc' },
  });

  const stats = new Map<
    string,
    { count: number; firstCaughtAt: Date; lastCaughtAt: Date }
  >();

  for (const row of catches) {
    const current = stats.get(row.dollId);
    if (!current) {
      stats.set(row.dollId, {
        count: 1,
        firstCaughtAt: row.caughtAt,
        lastCaughtAt: row.caughtAt,
      });
      continue;
    }
    current.count += 1;
    current.lastCaughtAt = row.caughtAt;
  }

  const collections = await db.dollCollection.findMany({
    where: { archived: false },
    include: {
      variants: { orderBy: { sortOrder: 'asc' } },
    },
    orderBy: { createdAt: 'asc' },
  });

  const groups: DollCollectionGroup[] = [];
  const dolls: DollCollectionEntry[] = [];
  let rareCount = 0;
  let superRareCount = 0;

  for (const collection of collections) {
    const entries = collection.variants.map((variant) =>
      toCollectionEntry(
        {
          id: variant.id,
          nameEn: variant.nameEn,
          nameTh: variant.nameTh,
          rarity: variant.rarity === 'RARE' || variant.rarity === 'SUPER_RARE' ? variant.rarity : 'COMMON',
          spawnWeight: variant.spawnWeight,
          color: variant.color,
          metalness: variant.metalness,
          roughness: variant.roughness,
          emissive: variant.emissive ?? undefined,
          emissiveIntensity: variant.emissiveIntensity ?? undefined,
        },
        collection.id,
        stats.get(variant.id),
      ),
    );

    groups.push({
      collection: toCollectionModel(collection),
      uniqueOwned: entries.filter((entry) => entry.ownedCount > 0).length,
      catalogSize: entries.length,
      dolls: entries,
    });
    dolls.push(...entries);
  }

  for (const row of catches) {
    const entry = dolls.find((doll) => doll.dollId === row.dollId);
    if (entry?.rarity === 'RARE') rareCount += 1;
    if (entry?.rarity === 'SUPER_RARE') superRareCount += 1;
  }

  return {
    totalCaught: catches.length,
    uniqueOwned: dolls.filter((doll) => doll.ownedCount > 0).length,
    catalogSize: dolls.length,
    rareCount,
    superRareCount,
    dolls,
    collections: groups,
  };
}

export async function loadCollectionCatalogSize(db: PlayDb, collectionId: string): Promise<number> {
  const variants = await loadCollectionVariants(db, collectionId);
  return variants.length;
}
