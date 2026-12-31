import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { getFamilyWeekday, getLocalDateKey } from './dates.ts';
import {
  addBonusSeconds,
  adjustTodaySeconds,
  applyQuotaUpdate,
  formatCountdown,
  liveRemainingSeconds,
  pauseTimePool,
  settleTimePool,
  startTimePool,
  type TimePoolState,
} from './time-pool.ts';

const WEEKDAY = new Date('2026-12-16T05:00:00.000Z');
const WEEKEND = new Date('2026-12-19T05:00:00.000Z');
const NEXT_MIDNIGHT = new Date('2026-12-16T17:05:00.000Z');

function pool(overrides: Partial<TimePoolState> = {}): TimePoolState {
  return {
    weekdayQuotaMinutes: 120,
    weekendQuotaMinutes: 180,
    label: null,
    poolDate: getLocalDateKey(WEEKDAY),
    remainingSeconds: 120 * 60,
    bonusSeconds: 0,
    runningSince: null,
    ...overrides,
  };
}

describe('Asia/Bangkok daily time pool', () => {
  it('uses the weekday quota on Monday through Friday and the weekend quota on Saturday and Sunday', () => {
    assert.equal(getFamilyWeekday(getLocalDateKey(WEEKDAY)), 3);
    assert.equal(getFamilyWeekday(getLocalDateKey(WEEKEND)), 6);

    const weekdayReset = settleTimePool(pool({ poolDate: '2026-12-15', remainingSeconds: 9999, bonusSeconds: 400 }), WEEKDAY);
    assert.equal(weekdayReset.poolDate, '2026-12-16');
    assert.equal(weekdayReset.remainingSeconds, 120 * 60);
    assert.equal(weekdayReset.bonusSeconds, 0);
    assert.equal(weekdayReset.runningSince, null);

    const weekendReset = settleTimePool(
      pool({ poolDate: '2026-12-18', remainingSeconds: 50, bonusSeconds: 90 }),
      WEEKEND,
    );
    assert.equal(weekendReset.poolDate, '2026-12-19');
    assert.equal(weekendReset.remainingSeconds, 180 * 60);
    assert.equal(weekendReset.bonusSeconds, 0);
  });

  it('discards unused time at Bangkok midnight and stops a timer that was still running', () => {
    const runningSince = new Date('2026-12-16T16:50:00.000Z');
    const reset = settleTimePool(
      pool({
        remainingSeconds: 30 * 60,
        bonusSeconds: 600,
        runningSince,
      }),
      NEXT_MIDNIGHT,
    );

    assert.equal(getLocalDateKey(NEXT_MIDNIGHT), '2026-12-17');
    assert.equal(reset.poolDate, '2026-12-17');
    assert.equal(reset.remainingSeconds, 120 * 60);
    assert.equal(reset.bonusSeconds, 0);
    assert.equal(reset.runningSince, null);
    assert.equal(liveRemainingSeconds(reset, NEXT_MIDNIGHT), 120 * 60);
  });

  it('commits elapsed seconds on pause and resumes from the stored remainder', () => {
    const startedAt = new Date('2026-12-16T05:00:00.000Z');
    const running = startTimePool(pool({ remainingSeconds: 1000, runningSince: null }), startedAt);
    assert.equal(running.runningSince?.toISOString(), startedAt.toISOString());

    const pausedAt = new Date('2026-12-16T05:00:25.900Z');
    const paused = pauseTimePool(running, pausedAt);
    assert.equal(paused.runningSince, null);
    assert.equal(paused.remainingSeconds, 975);

    const resumedAt = new Date('2026-12-16T05:10:00.000Z');
    const resumed = startTimePool(paused, resumedAt);
    assert.equal(resumed.remainingSeconds, 975);
    assert.equal(liveRemainingSeconds(resumed, new Date('2026-12-16T05:10:10.000Z')), 965);

    const again = startTimePool(resumed, resumedAt);
    assert.equal(again.runningSince?.toISOString(), resumed.runningSince?.toISOString());
  });

  it('stops a running timer once the live remainder reaches zero', () => {
    const startedAt = new Date('2026-12-16T05:00:00.000Z');
    const running = startTimePool(pool({ remainingSeconds: 10 }), startedAt);
    const later = new Date('2026-12-16T05:00:12.000Z');
    const settled = settleTimePool(running, later);
    assert.equal(settled.remainingSeconds, 0);
    assert.equal(settled.runningSince, null);
    assert.throws(() => startTimePool(settled, later), /No play time remaining today/);
  });

  it('adds coupon bonus without dropping a running timer and clamps adjustments at zero', () => {
    const startedAt = new Date('2026-12-16T05:00:00.000Z');
    const running = startTimePool(pool({ remainingSeconds: 1000 }), startedAt);
    const now = new Date('2026-12-16T05:00:30.000Z');
    const withBonus = addBonusSeconds(running, 60 * 60, now);

    assert.equal(withBonus.runningSince?.toISOString(), startedAt.toISOString());
    assert.equal(withBonus.bonusSeconds, 3600);
    assert.equal(liveRemainingSeconds(withBonus, now), 1000 - 30 + 3600);

    const drained = adjustTodaySeconds(withBonus, -10_000, now);
    assert.equal(drained.remainingSeconds, 0);
    assert.equal(drained.runningSince, null);
    assert.equal(drained.bonusSeconds, 0);
  });

  it('applies today quota changes as a remaining-time delta', () => {
    const now = WEEKDAY;
    const increased = applyQuotaUpdate(pool({ remainingSeconds: 1000 }), {
      weekdayQuotaMinutes: 150,
      weekendQuotaMinutes: 180,
    }, now);
    assert.equal(increased.remainingSeconds, 1000 + 30 * 60);

    const decreased = applyQuotaUpdate(increased, {
      weekdayQuotaMinutes: 0,
      weekendQuotaMinutes: 180,
    }, now);
    assert.equal(decreased.remainingSeconds, 0);
    assert.equal(decreased.weekdayQuotaMinutes, 0);
    assert.equal(formatCountdown(3661), '01:01:01');
  });
});

describe('daily time pool sqlite migration and coupon credit', { concurrency: 1 }, () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'scorzie-time-pool-'));
  const dbPath = join(tempDir, 'test.db');
  const databaseUrl = `file:${dbPath}`;
  const migrationsRoot = join(process.cwd(), 'prisma/migrations');
  const migrationDir = join(migrationsRoot, '20261228120000_daily_time_pool');
  const parkedMigrationDir = join(tempDir, 'parked_daily_time_pool');
  const laterMigrationNames = readdirSync(migrationsRoot)
    .filter((entry) => entry !== 'migration_lock.toml' && entry > '20261228120000_daily_time_pool')
    .sort();

  let prisma: typeof import('./prisma.ts').prisma;
  let loadTimePoolView: typeof import('./time-pool-store.ts').loadTimePoolView;
  let addTimePoolBonusMinutes: typeof import('./time-pool-store.ts').addTimePoolBonusMinutes;
  let childId = '';

  after(() => {
    if (readdirSafe(parkedMigrationDir) && !readdirSafe(migrationDir)) {
      renameSync(parkedMigrationDir, migrationDir);
    }
    for (const name of laterMigrationNames) {
      const parked = join(tempDir, `parked_${name}`);
      const current = join(migrationsRoot, name);
      if (readdirSafe(parked) && !readdirSafe(current)) {
        renameSync(parked, current);
      }
    }
    rmSync(tempDir, { recursive: true, force: true });
  });

  before(async () => {
    process.env.DATABASE_URL = databaseUrl;
    renameSync(migrationDir, parkedMigrationDir);
    for (const name of laterMigrationNames) {
      renameSync(join(migrationsRoot, name), join(tempDir, `parked_${name}`));
    }
    try {
      migrateDeploy(databaseUrl);
    } finally {
      renameSync(parkedMigrationDir, migrationDir);
      for (const name of laterMigrationNames) {
        renameSync(join(tempDir, `parked_${name}`), join(migrationsRoot, name));
      }
    }

    const legacy = new Database(dbPath);
    const child = legacy.prepare(
      'INSERT INTO User (id, name, role, pointsBalance, theme, colorMode) VALUES (?, ?, ?, ?, ?, ?) RETURNING id',
    ).get('child-1', 'Goody', 'CHILD', 20, 'sky-cloud', 'SYSTEM') as { id: string };
    legacy.prepare(
      'INSERT INTO Reward (id, title, pointsCost, isActive) VALUES (?, ?, ?, ?)',
    ).run('reward-1', 'Extra screen time', 10, 1);
    legacy.close();
    childId = child.id;

    migrateDeploy(databaseUrl);

    const prismaModule = await import('./prisma.ts');
    prisma = prismaModule.prisma;
    await prismaModule.ensureSqliteReady();
    ({ loadTimePoolView, addTimePoolBonusMinutes } = await import('./time-pool-store.ts'));
  });

  it('keeps existing family rows and backfills a time pool', () => {
    const db = new Database(dbPath, { readonly: true });
    const user = db.prepare('SELECT name FROM User WHERE id = ?').get(childId) as { name: string };
    const reward = db.prepare('SELECT timeMinutes FROM Reward WHERE id = ?').get('reward-1') as { timeMinutes: number };
    const poolRow = db.prepare(
      'SELECT weekdayQuotaMinutes, weekendQuotaMinutes FROM TimePool WHERE userId = ?',
    ).get(childId) as { weekdayQuotaMinutes: number; weekendQuotaMinutes: number };
    db.close();

    assert.equal(user.name, 'Goody');
    assert.equal(reward.timeMinutes, 0);
    assert.equal(poolRow.weekdayQuotaMinutes, 120);
    assert.equal(poolRow.weekendQuotaMinutes, 180);
  });

  it('credits coupon minutes onto today and keeps a running timer', async () => {
    const startedAt = WEEKDAY;
    const view = await prisma.$transaction(async (tx) => {
      await tx.timePool.update({
        where: { userId: childId },
        data: {
          poolDate: getLocalDateKey(startedAt),
          remainingSeconds: 1000,
          bonusSeconds: 0,
          runningSince: startedAt,
        },
      });
      return addTimePoolBonusMinutes(tx, childId, 60, new Date(startedAt.getTime() + 30_000));
    });

    assert.equal(view.bonusSeconds, 3600);
    assert.equal(view.remainingSeconds, 1000 - 30 + 3600);
    assert.equal(view.runningSince, startedAt.toISOString());

    const reloaded = await prisma.$transaction((tx) =>
      loadTimePoolView(childId, new Date(startedAt.getTime() + 40_000), tx),
    );
    assert.equal(reloaded.remainingSeconds, 1000 - 40 + 3600);
  });
});

function migrateDeploy(databaseUrl: string) {
  const migrate = spawnSync('npx', ['prisma', 'migrate', 'deploy'], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: databaseUrl },
    encoding: 'utf8',
  });
  if (migrate.status !== 0) {
    throw new Error(`prisma migrate deploy failed:\n${migrate.stdout}\n${migrate.stderr}`);
  }
}

function readdirSafe(path: string): boolean {
  try {
    readdirSync(path);
    return true;
  } catch {
    return false;
  }
}
