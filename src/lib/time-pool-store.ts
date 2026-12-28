import type { Prisma, TimePool } from '@prisma/client';
import { prisma } from './prisma';
import {
  DEFAULT_WEEKDAY_QUOTA_MINUTES,
  DEFAULT_WEEKEND_QUOTA_MINUTES,
  addBonusSeconds,
  adjustTodaySeconds,
  applyQuotaUpdate,
  pauseTimePool,
  removeBonusSeconds,
  settleTimePool,
  startTimePool,
  toTimePoolView,
  type TimePoolState,
  type TimePoolView,
} from './time-pool';

type TimePoolDb = Pick<Prisma.TransactionClient, 'timePool'>;

function toState(row: TimePool): TimePoolState {
  return {
    weekdayQuotaMinutes: row.weekdayQuotaMinutes,
    weekendQuotaMinutes: row.weekendQuotaMinutes,
    label: row.label,
    poolDate: row.poolDate,
    remainingSeconds: row.remainingSeconds,
    bonusSeconds: row.bonusSeconds,
    runningSince: row.runningSince,
  };
}

function stateChanged(before: TimePoolState, after: TimePoolState): boolean {
  return (
    before.poolDate !== after.poolDate ||
    before.remainingSeconds !== after.remainingSeconds ||
    before.bonusSeconds !== after.bonusSeconds ||
    before.weekdayQuotaMinutes !== after.weekdayQuotaMinutes ||
    before.weekendQuotaMinutes !== after.weekendQuotaMinutes ||
    before.label !== after.label ||
    (before.runningSince?.getTime() ?? null) !== (after.runningSince?.getTime() ?? null)
  );
}

async function persistState(db: TimePoolDb, userId: string, state: TimePoolState): Promise<TimePool> {
  return db.timePool.update({
    where: { userId },
    data: {
      weekdayQuotaMinutes: state.weekdayQuotaMinutes,
      weekendQuotaMinutes: state.weekendQuotaMinutes,
      label: state.label,
      poolDate: state.poolDate,
      remainingSeconds: state.remainingSeconds,
      bonusSeconds: state.bonusSeconds,
      runningSince: state.runningSince,
    },
  });
}

export async function ensureTimePoolRow(db: TimePoolDb, userId: string): Promise<TimePool> {
  const existing = await db.timePool.findUnique({ where: { userId } });
  if (existing) return existing;

  return db.timePool.create({
    data: {
      userId,
      weekdayQuotaMinutes: DEFAULT_WEEKDAY_QUOTA_MINUTES,
      weekendQuotaMinutes: DEFAULT_WEEKEND_QUOTA_MINUTES,
    },
  });
}

async function loadSettledPool(
  db: TimePoolDb,
  userId: string,
  now: Date,
): Promise<{ row: TimePool; state: TimePoolState }> {
  const row = await ensureTimePoolRow(db, userId);
  const current = toState(row);
  const settled = settleTimePool(current, now);
  if (!stateChanged(current, settled)) {
    return { row, state: settled };
  }

  const updated = await persistState(db, userId, settled);
  return { row: updated, state: toState(updated) };
}

async function saveIfChanged(
  db: TimePoolDb,
  userId: string,
  before: TimePoolState,
  after: TimePoolState,
): Promise<TimePoolState> {
  if (!stateChanged(before, after)) return after;
  const updated = await persistState(db, userId, after);
  return toState(updated);
}

export async function loadTimePoolView(
  userId: string,
  now = new Date(),
  db: TimePoolDb = prisma,
): Promise<TimePoolView> {
  const { state } = await loadSettledPool(db, userId, now);
  return toTimePoolView(userId, state, now);
}

export async function loadTimePoolViews(
  userIds: string[],
  now = new Date(),
): Promise<Record<string, TimePoolView>> {
  const views: Record<string, TimePoolView> = {};
  for (const userId of userIds) {
    views[userId] = await prisma.$transaction((tx) => loadTimePoolView(userId, now, tx));
  }
  return views;
}

export async function startTimePoolForUser(
  userId: string,
  now = new Date(),
  db: TimePoolDb = prisma,
): Promise<TimePoolView> {
  const { state } = await loadSettledPool(db, userId, now);
  const next = startTimePool(state, now);
  const saved = await saveIfChanged(db, userId, state, next);
  return toTimePoolView(userId, saved, now);
}

export async function pauseTimePoolForUser(
  userId: string,
  now = new Date(),
  db: TimePoolDb = prisma,
): Promise<TimePoolView> {
  const { state } = await loadSettledPool(db, userId, now);
  const next = pauseTimePool(state, now);
  const saved = await saveIfChanged(db, userId, state, next);
  return toTimePoolView(userId, saved, now);
}

export async function settleTimePoolForUser(
  userId: string,
  now = new Date(),
  db: TimePoolDb = prisma,
): Promise<TimePoolView> {
  return loadTimePoolView(userId, now, db);
}

export async function adjustTimePoolForUser(
  userId: string,
  deltaSeconds: number,
  now = new Date(),
  db: TimePoolDb = prisma,
): Promise<TimePoolView> {
  const { state } = await loadSettledPool(db, userId, now);
  const next = adjustTodaySeconds(state, deltaSeconds, now);
  const saved = await saveIfChanged(db, userId, state, next);
  return toTimePoolView(userId, saved, now);
}

export async function updateTimePoolSettingsForUser(
  userId: string,
  settings: {
    weekdayQuotaMinutes: number;
    weekendQuotaMinutes: number;
    label?: string | null;
  },
  now = new Date(),
  db: TimePoolDb = prisma,
): Promise<TimePoolView> {
  const { state } = await loadSettledPool(db, userId, now);
  const next = applyQuotaUpdate(state, settings, now);
  const saved = await saveIfChanged(db, userId, state, next);
  return toTimePoolView(userId, saved, now);
}

export async function addTimePoolBonusMinutes(
  db: TimePoolDb,
  userId: string,
  minutes: number,
  now = new Date(),
): Promise<TimePoolView> {
  const { state } = await loadSettledPool(db, userId, now);
  if (minutes <= 0) {
    return toTimePoolView(userId, state, now);
  }

  const next = addBonusSeconds(state, minutes * 60, now);
  const saved = await saveIfChanged(db, userId, state, next);
  return toTimePoolView(userId, saved, now);
}

export async function removeTimePoolBonusMinutes(
  db: TimePoolDb,
  userId: string,
  minutes: number,
  now = new Date(),
): Promise<TimePoolView> {
  const { state } = await loadSettledPool(db, userId, now);
  if (minutes <= 0) {
    return toTimePoolView(userId, state, now);
  }

  const next = removeBonusSeconds(state, minutes * 60, now);
  const saved = await saveIfChanged(db, userId, state, next);
  return toTimePoolView(userId, saved, now);
}

export async function createDefaultTimePool(
  db: TimePoolDb,
  userId: string,
): Promise<void> {
  await db.timePool.create({
    data: {
      userId,
      weekdayQuotaMinutes: DEFAULT_WEEKDAY_QUOTA_MINUTES,
      weekendQuotaMinutes: DEFAULT_WEEKEND_QUOTA_MINUTES,
    },
  });
}
