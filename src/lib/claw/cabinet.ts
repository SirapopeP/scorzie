import type { Prisma } from '@prisma/client';
import {
  CLAW_CABINET_ID,
  CLAW_RESET_MS,
  CLAW_SLOT_COUNT,
} from './constants';
import { rollCabinetDollIds } from './dolls';
import type { ClawCabinetState } from './types';

type CabinetDb = Prisma.TransactionClient;

function nextResetAt(now: Date): Date {
  return new Date(now.getTime() + CLAW_RESET_MS);
}

export function serializeCabinet(cabinet: {
  cycleId: string;
  resetAt: Date;
  resetsAt: Date;
  slots: Array<{ slotIndex: number; dollId: string; caught: boolean }>;
}): ClawCabinetState {
  const slots = [...cabinet.slots]
    .sort((left, right) => left.slotIndex - right.slotIndex)
    .map((slot) => ({
      slotIndex: slot.slotIndex,
      dollId: slot.dollId,
      caught: slot.caught,
    }));

  return {
    cycleId: cabinet.cycleId,
    resetAt: cabinet.resetAt.toISOString(),
    resetsAt: cabinet.resetsAt.toISOString(),
    remainingCount: slots.filter((slot) => !slot.caught).length,
    slots,
  };
}

async function loadCabinetWithSlots(db: CabinetDb, cycleId?: string) {
  const cabinet = await db.clawCabinet.findUnique({
    where: { id: CLAW_CABINET_ID },
  });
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

async function refillCabinet(
  db: CabinetDb,
  now: Date,
  random: () => number,
): Promise<ClawCabinetState> {
  const cycleId = crypto.randomUUID();
  const dollIds = rollCabinetDollIds(CLAW_SLOT_COUNT, random);
  const resetAt = now;
  const resetsAt = nextResetAt(now);

  await db.clawCabinet.upsert({
    where: { id: CLAW_CABINET_ID },
    create: {
      id: CLAW_CABINET_ID,
      cycleId,
      resetAt,
      resetsAt,
    },
    update: {
      cycleId,
      resetAt,
      resetsAt,
    },
  });

  await db.clawCabinetSlot.createMany({
    data: dollIds.map((dollId, slotIndex) => ({
      cabinetId: CLAW_CABINET_ID,
      cycleId,
      slotIndex,
      dollId,
      caught: false,
    })),
  });

  return serializeCabinet({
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
  now: Date = new Date(),
  random: () => number = Math.random,
): Promise<ClawCabinetState> {
  const cabinet = await loadCabinetWithSlots(db);
  if (!cabinet || cabinet.slots.length !== CLAW_SLOT_COUNT) {
    return refillCabinet(db, now, random);
  }

  const empty = cabinet.slots.every((slot) => slot.caught);
  const expired = cabinet.resetsAt.getTime() <= now.getTime();
  if (empty || expired) {
    return refillCabinet(db, now, random);
  }

  return serializeCabinet(cabinet);
}

export async function loadCabinetState(
  db: CabinetDb,
  now: Date = new Date(),
): Promise<ClawCabinetState> {
  return ensureCabinetReady(db, now);
}
