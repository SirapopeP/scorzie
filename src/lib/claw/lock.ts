import type { Prisma } from '@prisma/client';
import { CLAW_PLAY_ACTIVE, CLAW_PLAY_FINISHED } from './constants';
import { CLAW_LOCK_TTL_MS } from './lock-constants';

type LockDb = Prisma.TransactionClient;

export type CabinetLockView = {
  cabinetId: string;
  userId: string;
  userName: string;
  expiresAt: string;
  heldByYou: boolean;
};

export type AcquiredCabinetLock = {
  token: string;
  expiresAt: string;
  cabinetId: string;
};

function expiryFrom(now: Date): Date {
  return new Date(now.getTime() + CLAW_LOCK_TTL_MS);
}

async function loadLock(db: LockDb, cabinetId: string) {
  return db.clawCabinetLock.findUnique({
    where: { cabinetId },
    include: { user: { select: { id: true, name: true } } },
  });
}

export async function clearExpiredCabinetLocks(db: LockDb, now: Date = new Date()): Promise<void> {
  await db.clawCabinetLock.deleteMany({
    where: { expiresAt: { lte: now } },
  });
}

async function finishAbandonedPlays(
  db: LockDb,
  cabinetId: string,
  holderUserId: string,
  now: Date,
): Promise<void> {
  await db.clawPlay.updateMany({
    where: {
      cabinetId,
      status: CLAW_PLAY_ACTIVE,
      userId: { not: holderUserId },
    },
    data: {
      status: CLAW_PLAY_FINISHED,
      caughtSlotIndex: null,
      caughtDollId: null,
      finishedAt: now,
    },
  });
}

export async function readCabinetLock(
  db: LockDb,
  cabinetId: string,
  viewerUserId: string,
  now: Date = new Date(),
): Promise<CabinetLockView | null> {
  await clearExpiredCabinetLocks(db, now);
  const lock = await loadLock(db, cabinetId);
  if (!lock) return null;
  return {
    cabinetId: lock.cabinetId,
    userId: lock.userId,
    userName: lock.user.name,
    expiresAt: lock.expiresAt.toISOString(),
    heldByYou: lock.userId === viewerUserId,
  };
}

export async function acquireCabinetLock(
  db: LockDb,
  cabinetId: string,
  userId: string,
  now: Date = new Date(),
): Promise<AcquiredCabinetLock> {
  const cabinet = await db.clawCabinet.findUnique({
    where: { id: cabinetId },
    select: { id: true, archived: true, isOpen: true },
  });
  if (!cabinet || cabinet.archived) throw new Error('Cabinet not found');
  if (!cabinet.isOpen) throw new Error('Cabinet is closed');

  await clearExpiredCabinetLocks(db, now);
  const existing = await loadLock(db, cabinetId);
  if (existing && existing.userId !== userId) {
    throw new Error('Cabinet is being played by someone else');
  }

  const token = crypto.randomUUID();
  const expiresAt = expiryFrom(now);

  if (existing) {
    await db.clawCabinetLock.update({
      where: { cabinetId },
      data: { token, heartbeatAt: now, expiresAt, userId },
    });
  } else {
    await db.clawCabinetLock.create({
      data: {
        cabinetId,
        userId,
        token,
        heartbeatAt: now,
        expiresAt,
      },
    });
  }

  await finishAbandonedPlays(db, cabinetId, userId, now);

  return { token, expiresAt: expiresAt.toISOString(), cabinetId };
}

export async function heartbeatCabinetLock(
  db: LockDb,
  cabinetId: string,
  userId: string,
  token: string,
  now: Date = new Date(),
): Promise<AcquiredCabinetLock> {
  await clearExpiredCabinetLocks(db, now);
  const existing = await loadLock(db, cabinetId);
  if (!existing || existing.userId !== userId || existing.token !== token) {
    throw new Error('Cabinet lock lost');
  }

  const expiresAt = expiryFrom(now);
  await db.clawCabinetLock.update({
    where: { cabinetId },
    data: { heartbeatAt: now, expiresAt },
  });
  return { token, expiresAt: expiresAt.toISOString(), cabinetId };
}

export async function releaseCabinetLock(
  db: LockDb,
  cabinetId: string,
  userId: string,
  token: string,
): Promise<void> {
  const existing = await db.clawCabinetLock.findUnique({ where: { cabinetId } });
  if (!existing) return;
  if (existing.userId !== userId || existing.token !== token) return;
  await db.clawCabinetLock.delete({ where: { cabinetId } });
}

export async function forceReleaseCabinetLock(db: LockDb, cabinetId: string, now: Date = new Date()): Promise<void> {
  const cabinet = await db.clawCabinet.findUnique({
    where: { id: cabinetId },
    select: { id: true, archived: true },
  });
  if (!cabinet || cabinet.archived) throw new Error('Cabinet not found');

  await db.clawCabinetLock.deleteMany({ where: { cabinetId } });
  await db.clawPlay.updateMany({
    where: { cabinetId, status: CLAW_PLAY_ACTIVE },
    data: {
      status: CLAW_PLAY_FINISHED,
      caughtSlotIndex: null,
      caughtDollId: null,
      finishedAt: now,
    },
  });
}

export async function requireCabinetLock(
  db: LockDb,
  cabinetId: string,
  userId: string,
  token: string | null | undefined,
  now: Date = new Date(),
): Promise<void> {
  if (!token) throw new Error('Cabinet lock required');
  await clearExpiredCabinetLocks(db, now);
  const existing = await loadLock(db, cabinetId);
  if (!existing || existing.userId !== userId || existing.token !== token) {
    throw new Error('Cabinet lock required');
  }
}
