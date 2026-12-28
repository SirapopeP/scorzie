import type { Prisma } from '@prisma/client';
import { decrementUserPointsIfEnough } from '../points';
import { CLAW_PLAY_REASON } from '../transaction-reasons';
import { ensureCabinetReady, serializeCabinet } from './cabinet';
import {
  CLAW_CABINET_ID,
  CLAW_PLAY_ACTIVE,
  CLAW_PLAY_COST,
  CLAW_PLAY_FINISHED,
  CLAW_SLOT_COUNT,
} from './constants';
import { DOLL_CATALOG, getDollById, requireDollById } from './dolls';
import type {
  CaughtDollResult,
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

function toCaughtDoll(
  dollId: string,
  isNew: boolean,
  ownedCount: number,
): CaughtDollResult {
  const doll = requireDollById(dollId);
  return {
    dollId: doll.id,
    nameEn: doll.nameEn,
    nameTh: doll.nameTh,
    rarity: doll.rarity,
    color: doll.color,
    isNew,
    ownedCount,
  };
}

export async function startClawPlayForUser(
  db: PlayDb,
  userId: string,
  now: Date = new Date(),
): Promise<StartClawPlayResult> {
  const cabinet = await ensureCabinetReady(db, now);

  const activePlay = await db.clawPlay.findFirst({
    where: { userId, status: CLAW_PLAY_ACTIVE },
    orderBy: { startedAt: 'desc' },
  });

  if (activePlay) {
    return {
      playId: activePlay.id,
      resumed: true,
      pointsBalance: await readPointsBalance(db, userId),
      cabinet,
    };
  }

  await decrementUserPointsIfEnough(db, userId, CLAW_PLAY_COST);

  await db.transaction.create({
    data: {
      userId,
      createdById: userId,
      amount: -CLAW_PLAY_COST,
      reason: CLAW_PLAY_REASON,
    },
  });

  const play = await db.clawPlay.create({
    data: {
      userId,
      cabinetId: CLAW_CABINET_ID,
      cycleId: cabinet.cycleId,
      status: CLAW_PLAY_ACTIVE,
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
): Promise<FinishClawPlayResult> {
  const play = await db.clawPlay.findUnique({
    where: { id: playId },
  });

  if (!play || play.userId !== userId) {
    throw new Error('Claw play not found');
  }

  if (play.status === CLAW_PLAY_FINISHED) {
    const cabinet = await ensureCabinetReady(db, now);
    const ownedCount = play.caughtDollId
      ? await ownedCountForDoll(db, userId, play.caughtDollId)
      : 0;
    return {
      playId: play.id,
      caught: play.caughtDollId
        ? toCaughtDoll(play.caughtDollId, ownedCount === 1, ownedCount)
        : null,
      cabinet,
      cabinetReset: false,
    };
  }

  if (play.status !== CLAW_PLAY_ACTIVE) {
    throw new Error('Claw play is already finished');
  }

  let cabinet = await ensureCabinetReady(db, now);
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
            cabinetId: CLAW_CABINET_ID,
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

      caught = toCaughtDoll(slot.dollId, previousCount === 0, previousCount + 1);

      const remaining = await db.clawCabinetSlot.count({
        where: {
          cabinetId: CLAW_CABINET_ID,
          cycleId: play.cycleId,
          caught: false,
        },
      });

      if (remaining === 0) {
        cabinet = await ensureCabinetReady(db, now);
        cabinetReset = true;
      } else {
        const refreshed = await db.clawCabinet.findUnique({
          where: { id: CLAW_CABINET_ID },
        });
        const slots = await db.clawCabinetSlot.findMany({
          where: { cabinetId: CLAW_CABINET_ID, cycleId: play.cycleId },
          orderBy: { slotIndex: 'asc' },
          select: { slotIndex: true, dollId: true, caught: true },
        });
        if (refreshed) {
          cabinet = serializeCabinet({ ...refreshed, slots });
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

export async function loadActiveClawPlayId(
  db: PlayDb,
  userId: string,
): Promise<string | null> {
  const play = await db.clawPlay.findFirst({
    where: { userId, status: CLAW_PLAY_ACTIVE },
    orderBy: { startedAt: 'desc' },
    select: { id: true },
  });
  return play?.id ?? null;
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

  const dolls = DOLL_CATALOG.map((doll) => {
    const owned = stats.get(doll.id);
    return {
      dollId: doll.id,
      nameEn: doll.nameEn,
      nameTh: doll.nameTh,
      rarity: doll.rarity,
      color: doll.color,
      metalness: doll.metalness,
      roughness: doll.roughness,
      emissive: doll.emissive,
      ownedCount: owned?.count ?? 0,
      firstCaughtAt: owned?.firstCaughtAt.toISOString() ?? null,
      lastCaughtAt: owned?.lastCaughtAt.toISOString() ?? null,
    };
  });

  return {
    totalCaught: catches.length,
    uniqueOwned: dolls.filter((doll) => doll.ownedCount > 0).length,
    catalogSize: DOLL_CATALOG.length,
    rareCount: catches.filter((row) => getDollById(row.dollId)?.rarity === 'RARE').length,
    superRareCount: catches.filter((row) => getDollById(row.dollId)?.rarity === 'SUPER_RARE').length,
    dolls,
  };
}
