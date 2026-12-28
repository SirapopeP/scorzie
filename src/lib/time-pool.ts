import { getFamilyWeekday, getLocalDateKey } from './dates';

export const DEFAULT_WEEKDAY_QUOTA_MINUTES = 120;
export const DEFAULT_WEEKEND_QUOTA_MINUTES = 180;
export const MAX_QUOTA_MINUTES = 24 * 60;
export const MAX_TIME_BONUS_MINUTES = 24 * 60;
export const MAX_TIME_POOL_LABEL_LENGTH = 40;
export const TIME_POOL_ADJUST_STEP_MINUTES = 15;

export type TimePoolStatus = 'running' | 'paused' | 'expired';

export type TimePoolState = {
  weekdayQuotaMinutes: number;
  weekendQuotaMinutes: number;
  label: string | null;
  poolDate: string;
  remainingSeconds: number;
  bonusSeconds: number;
  runningSince: Date | null;
};

export type TimePoolView = {
  userId: string;
  label: string | null;
  weekdayQuotaMinutes: number;
  weekendQuotaMinutes: number;
  todayQuotaMinutes: number;
  poolDate: string;
  remainingSeconds: number;
  bonusSeconds: number;
  runningSince: string | null;
  serverNow: string;
  status: TimePoolStatus;
};

export function isWeekendDateKey(dateKey: string): boolean {
  const weekday = getFamilyWeekday(dateKey);
  return weekday === 0 || weekday === 6;
}

export function quotaMinutesForDate(
  pool: Pick<TimePoolState, 'weekdayQuotaMinutes' | 'weekendQuotaMinutes'>,
  dateKey: string,
): number {
  return isWeekendDateKey(dateKey) ? pool.weekendQuotaMinutes : pool.weekdayQuotaMinutes;
}

export function liveRemainingSeconds(
  pool: Pick<TimePoolState, 'remainingSeconds' | 'runningSince'>,
  now: Date,
): number {
  const stored = Math.max(0, pool.remainingSeconds);
  if (!pool.runningSince) return stored;

  const elapsedSeconds = Math.max(0, Math.floor((now.getTime() - pool.runningSince.getTime()) / 1000));
  return Math.max(0, stored - elapsedSeconds);
}

export function timePoolStatus(
  pool: Pick<TimePoolState, 'remainingSeconds' | 'runningSince'>,
  now: Date,
): TimePoolStatus {
  const remaining = liveRemainingSeconds(pool, now);
  if (remaining <= 0) return 'expired';
  return pool.runningSince ? 'running' : 'paused';
}

export function settleTimePool(pool: TimePoolState, now: Date): TimePoolState {
  const today = getLocalDateKey(now);
  if (pool.poolDate !== today) {
    return {
      ...pool,
      poolDate: today,
      remainingSeconds: quotaMinutesForDate(pool, today) * 60,
      bonusSeconds: 0,
      runningSince: null,
    };
  }

  const remainingSeconds = Math.max(0, pool.remainingSeconds);
  const bonusSeconds = Math.max(0, pool.bonusSeconds);
  const live = liveRemainingSeconds({ remainingSeconds, runningSince: pool.runningSince }, now);

  if (pool.runningSince && live === 0) {
    return {
      ...pool,
      remainingSeconds: 0,
      bonusSeconds,
      runningSince: null,
    };
  }

  return {
    ...pool,
    remainingSeconds,
    bonusSeconds,
  };
}

export function pauseTimePool(pool: TimePoolState, now: Date): TimePoolState {
  const settled = settleTimePool(pool, now);
  if (!settled.runningSince) return settled;

  return {
    ...settled,
    remainingSeconds: liveRemainingSeconds(settled, now),
    runningSince: null,
  };
}

export function startTimePool(pool: TimePoolState, now: Date): TimePoolState {
  const settled = settleTimePool(pool, now);
  const live = liveRemainingSeconds(settled, now);
  if (live <= 0) {
    throw new Error('No play time remaining today');
  }
  if (settled.runningSince) {
    return settled;
  }

  return {
    ...settled,
    remainingSeconds: live,
    runningSince: now,
  };
}

function applyLiveDelta(pool: TimePoolState, deltaSeconds: number, now: Date): TimePoolState {
  const settled = settleTimePool(pool, now);
  const live = liveRemainingSeconds(settled, now);
  const nextLive = Math.max(0, live + deltaSeconds);

  if (!settled.runningSince || nextLive === 0) {
    return {
      ...settled,
      remainingSeconds: nextLive,
      runningSince: null,
    };
  }

  const elapsedSeconds = Math.max(
    0,
    Math.floor((now.getTime() - settled.runningSince.getTime()) / 1000),
  );

  return {
    ...settled,
    remainingSeconds: nextLive + elapsedSeconds,
    runningSince: settled.runningSince,
  };
}

export function addBonusSeconds(pool: TimePoolState, bonusSeconds: number, now: Date): TimePoolState {
  const settled = settleTimePool(pool, now);
  if (bonusSeconds <= 0) return settled;

  const next = applyLiveDelta(settled, bonusSeconds, now);
  return {
    ...next,
    bonusSeconds: settled.bonusSeconds + bonusSeconds,
  };
}

export function removeBonusSeconds(pool: TimePoolState, bonusSeconds: number, now: Date): TimePoolState {
  const settled = settleTimePool(pool, now);
  if (bonusSeconds <= 0) return settled;

  const next = applyLiveDelta(settled, -bonusSeconds, now);
  return {
    ...next,
    bonusSeconds: Math.max(0, settled.bonusSeconds - bonusSeconds),
  };
}

export function adjustTodaySeconds(pool: TimePoolState, deltaSeconds: number, now: Date): TimePoolState {
  if (!Number.isInteger(deltaSeconds) || deltaSeconds === 0) {
    throw new Error('Time adjustment must be a non-zero integer');
  }

  const settled = settleTimePool(pool, now);
  const next = applyLiveDelta(settled, deltaSeconds, now);
  return {
    ...next,
    bonusSeconds: Math.max(0, settled.bonusSeconds + deltaSeconds),
  };
}

export function applyQuotaUpdate(
  pool: TimePoolState,
  nextQuotas: {
    weekdayQuotaMinutes: number;
    weekendQuotaMinutes: number;
    label?: string | null;
  },
  now: Date,
): TimePoolState {
  const settled = settleTimePool(pool, now);
  const previousQuota = quotaMinutesForDate(settled, settled.poolDate);
  const updated: TimePoolState = {
    ...settled,
    weekdayQuotaMinutes: nextQuotas.weekdayQuotaMinutes,
    weekendQuotaMinutes: nextQuotas.weekendQuotaMinutes,
    label: nextQuotas.label === undefined ? settled.label : nextQuotas.label,
  };
  const nextQuota = quotaMinutesForDate(updated, updated.poolDate);
  const deltaSeconds = (nextQuota - previousQuota) * 60;
  if (deltaSeconds === 0) return updated;
  return applyLiveDelta(updated, deltaSeconds, now);
}

export function parseQuotaMinutes(value: unknown, fieldLabel: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > MAX_QUOTA_MINUTES) {
    throw new Error(`${fieldLabel} must be an integer from 0 to ${MAX_QUOTA_MINUTES}`);
  }
  return value;
}

export function parseTimeBonusMinutes(value: unknown): number {
  if (value === undefined || value === null || value === '') return 0;
  const minutes = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > MAX_TIME_BONUS_MINUTES) {
    throw new Error(`Time bonus must be an integer from 0 to ${MAX_TIME_BONUS_MINUTES}`);
  }
  return minutes;
}

export function parseTimePoolLabel(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new Error('Time pool label is invalid');
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > MAX_TIME_POOL_LABEL_LENGTH) {
    throw new Error(`Time pool label must be at most ${MAX_TIME_POOL_LABEL_LENGTH} characters`);
  }
  return trimmed;
}

export function formatCountdown(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return [hours, minutes, secs].map((part) => String(part).padStart(2, '0')).join(':');
}

export function toTimePoolView(userId: string, pool: TimePoolState, now: Date): TimePoolView {
  const settled = settleTimePool(pool, now);
  return {
    userId,
    label: settled.label,
    weekdayQuotaMinutes: settled.weekdayQuotaMinutes,
    weekendQuotaMinutes: settled.weekendQuotaMinutes,
    todayQuotaMinutes: quotaMinutesForDate(settled, settled.poolDate),
    poolDate: settled.poolDate,
    remainingSeconds: liveRemainingSeconds(settled, now),
    bonusSeconds: settled.bonusSeconds,
    runningSince: settled.runningSince ? settled.runningSince.toISOString() : null,
    serverNow: now.toISOString(),
    status: timePoolStatus(settled, now),
  };
}
