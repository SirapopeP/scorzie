import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { getLocalDateKey } from './dates.ts';

describe('coupon wallet redeem and use', { concurrency: 1 }, () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'scorzie-coupon-wallet-'));
  const dbPath = join(tempDir, 'test.db');
  const databaseUrl = `file:${dbPath}`;

  let prisma: typeof import('./prisma.ts').prisma;
  let redeemRewardForUser: typeof import('./redemption-store.ts').redeemRewardForUser;
  let markRedemptionUsedForActor: typeof import('./redemption-store.ts').markRedemptionUsedForActor;
  let migratePendingRedemptionsIntoWallet: typeof import('./redemption-store.ts').migratePendingRedemptionsIntoWallet;
  let loadTimePoolView: typeof import('./time-pool-store.ts').loadTimePoolView;
  let startTimePoolForUser: typeof import('./time-pool-store.ts').startTimePoolForUser;
  let pauseTimePoolForUser: typeof import('./time-pool-store.ts').pauseTimePoolForUser;

  let childId = '';
  let parentId = '';
  let snackId = '';
  let timeCouponId = '';
  let poorChildId = '';

  before(async () => {
    process.env.DATABASE_URL = databaseUrl;

    const migrate = spawnSync('npx', ['prisma', 'migrate', 'deploy'], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: databaseUrl },
      encoding: 'utf8',
    });
    if (migrate.status !== 0) {
      throw new Error(`prisma migrate deploy failed:\n${migrate.stdout}\n${migrate.stderr}`);
    }

    ({ prisma } = await import('./prisma.ts'));
    ({
      redeemRewardForUser,
      markRedemptionUsedForActor,
      migratePendingRedemptionsIntoWallet,
    } = await import('./redemption-store.ts'));
    ({ loadTimePoolView, startTimePoolForUser, pauseTimePoolForUser } = await import('./time-pool-store.ts'));

    const parent = await prisma.user.create({
      data: { name: 'Parent', role: 'PARENT', pointsBalance: 0 },
    });
    const child = await prisma.user.create({
      data: { name: 'Child', role: 'CHILD', pointsBalance: 40 },
    });
    const poorChild = await prisma.user.create({
      data: { name: 'Poor', role: 'CHILD', pointsBalance: 3 },
    });
    parentId = parent.id;
    childId = child.id;
    poorChildId = poorChild.id;

    const snack = await prisma.reward.create({
      data: { title: 'Ice cream', pointsCost: 10, isActive: true, timeMinutes: 0 },
    });
    const timeCoupon = await prisma.reward.create({
      data: { title: 'Play time', pointsCost: 15, isActive: true, timeMinutes: 30 },
    });
    snackId = snack.id;
    timeCouponId = timeCoupon.id;
  });

  after(async () => {
    await prisma?.$disconnect();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('deducts points once and puts the coupon in the wallet without approval', async () => {
    const before = await prisma.user.findUniqueOrThrow({ where: { id: childId } });
    const redeemed = await redeemRewardForUser(childId, snackId);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: childId } });
    const redemption = await prisma.redemption.findUniqueOrThrow({ where: { id: redeemed.redemptionId } });
    const spends = await prisma.transaction.findMany({
      where: { userId: childId, amount: { lt: 0 } },
    });

    assert.equal(after.pointsBalance, before.pointsBalance - 10);
    assert.equal(redemption.status, 'APPROVED');
    assert.equal(redemption.usedAt, null);
    assert.equal(redemption.pointsCost, 10);
    assert.equal(spends.length, 1);
    assert.equal(spends[0]?.amount, -10);
  });

  it('fails cleanly when the redeemer does not have enough points', async () => {
    await assert.rejects(() => redeemRewardForUser(poorChildId, snackId), /Not enough points/);
    const poor = await prisma.user.findUniqueOrThrow({ where: { id: poorChildId } });
    const redemptions = await prisma.redemption.count({ where: { userId: poorChildId } });
    assert.equal(poor.pointsBalance, 3);
    assert.equal(redemptions, 0);
  });

  it('lets the owner use a wallet coupon once and rejects a second use', async () => {
    const redeemed = await redeemRewardForUser(childId, snackId);
    const first = await markRedemptionUsedForActor({ id: childId, role: 'CHILD' }, redeemed.redemptionId);
    assert.equal(first.addedMinutes, 0);

    const used = await prisma.redemption.findUniqueOrThrow({ where: { id: redeemed.redemptionId } });
    assert.ok(used.usedAt);
    assert.equal(used.usedById, childId);

    await assert.rejects(
      () => markRedemptionUsedForActor({ id: childId, role: 'CHILD' }, redeemed.redemptionId),
      /already marked as used/,
    );
  });

  it('adds timeMinutes to today\'s pool when a paused timer uses a time coupon', async () => {
    const now = new Date();
    await prisma.timePool.upsert({
      where: { userId: childId },
      update: {
        poolDate: getLocalDateKey(now),
        remainingSeconds: 1200,
        bonusSeconds: 0,
        runningSince: null,
      },
      create: {
        userId: childId,
        poolDate: getLocalDateKey(now),
        remainingSeconds: 1200,
        bonusSeconds: 0,
      },
    });

    const redeemed = await redeemRewardForUser(childId, timeCouponId);
    const beforeUse = await prisma.$transaction((tx) => loadTimePoolView(childId, now, tx));
    assert.equal(beforeUse.remainingSeconds, 1200);
    assert.equal(beforeUse.bonusSeconds, 0);

    const used = await markRedemptionUsedForActor({ id: childId, role: 'CHILD' }, redeemed.redemptionId);
    assert.equal(used.addedMinutes, 30);

    const afterUse = await prisma.$transaction((tx) => loadTimePoolView(childId, new Date(), tx));
    assert.equal(afterUse.bonusSeconds, 30 * 60);
    assert.equal(afterUse.remainingSeconds, 1200 + 30 * 60);
    assert.equal(afterUse.runningSince, null);
    assert.equal(afterUse.poolDate, getLocalDateKey());
  });

  it('adds timeMinutes without stopping a running timer', async () => {
    const startedAt = new Date();
    await prisma.timePool.upsert({
      where: { userId: parentId },
      update: {
        poolDate: getLocalDateKey(startedAt),
        remainingSeconds: 1000,
        bonusSeconds: 0,
        runningSince: startedAt,
      },
      create: {
        userId: parentId,
        poolDate: getLocalDateKey(startedAt),
        remainingSeconds: 1000,
        bonusSeconds: 0,
        runningSince: startedAt,
      },
    });
    await prisma.user.update({
      where: { id: parentId },
      data: { pointsBalance: 20 },
    });

    const redeemed = await redeemRewardForUser(parentId, timeCouponId);
    await markRedemptionUsedForActor({ id: parentId, role: 'PARENT' }, redeemed.redemptionId);

    const view = await prisma.$transaction((tx) =>
      loadTimePoolView(parentId, new Date(startedAt.getTime() + 5_000), tx),
    );
    assert.equal(view.bonusSeconds, 30 * 60);
    assert.equal(view.runningSince, startedAt.toISOString());
    assert.equal(view.remainingSeconds, 1000 - 5 + 30 * 60);
  });

  it('moves leftover pending redemptions into the wallet without changing balances', async () => {
    const pending = await prisma.redemption.create({
      data: {
        rewardId: snackId,
        userId: childId,
        status: 'PENDING',
        pointsCost: 10,
      },
    });
    const before = await prisma.user.findUniqueOrThrow({ where: { id: childId } });
    const moved = await migratePendingRedemptionsIntoWallet();
    const after = await prisma.user.findUniqueOrThrow({ where: { id: childId } });
    const updated = await prisma.redemption.findUniqueOrThrow({ where: { id: pending.id } });

    assert.equal(moved >= 1, true);
    assert.equal(updated.status, 'APPROVED');
    assert.equal(after.pointsBalance, before.pointsBalance);

    const second = await migratePendingRedemptionsIntoWallet();
    assert.equal(second, 0);
  });

  it('starts and pauses the owner pool around coupon use without dropping the bonus', async () => {
    await prisma.user.update({
      where: { id: childId },
      data: { pointsBalance: 40 },
    });
    await prisma.$transaction((tx) => pauseTimePoolForUser(childId, new Date(), tx));
    const redeemed = await redeemRewardForUser(childId, timeCouponId);
    await prisma.$transaction((tx) => startTimePoolForUser(childId, new Date(), tx));
    await markRedemptionUsedForActor({ id: childId, role: 'CHILD' }, redeemed.redemptionId);
    const running = await prisma.$transaction((tx) => loadTimePoolView(childId, new Date(), tx));
    assert.equal(running.status, 'running');
    assert.equal(running.bonusSeconds >= 30 * 60, true);
  });
});

describe('pending redemption wallet migration', { concurrency: 1 }, () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'scorzie-wallet-migrate-'));
  const dbPath = join(tempDir, 'test.db');
  const databaseUrl = `file:${dbPath}`;
  const migrationDir = join(process.cwd(), 'prisma/migrations/20261229150000_redeem_into_wallet');
  const parkedMigrationDir = join(tempDir, 'parked_redeem_into_wallet');

  after(() => {
    if (readdirSafe(parkedMigrationDir) && !readdirSafe(migrationDir)) {
      renameSync(parkedMigrationDir, migrationDir);
    }
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('approves pending rows on an existing sqlite database without touching points', () => {
    renameSync(migrationDir, parkedMigrationDir);
    try {
      migrateDeploy(databaseUrl);
    } finally {
      renameSync(parkedMigrationDir, migrationDir);
    }

    const legacy = new Database(dbPath);
    legacy.prepare(
      'INSERT INTO User (id, name, role, pointsBalance, theme, colorMode) VALUES (?, ?, ?, ?, ?, ?)',
    ).run('child-1', 'Goody', 'CHILD', 12, 'sky-cloud', 'SYSTEM');
    legacy.prepare(
      'INSERT INTO Reward (id, title, pointsCost, isActive, timeMinutes) VALUES (?, ?, ?, ?, ?)',
    ).run('reward-1', 'Snack', 10, 1, 0);
    legacy.prepare(
      'INSERT INTO Redemption (id, rewardId, userId, status, pointsCost, timestamp) VALUES (?, ?, ?, ?, ?, ?)',
    ).run('pending-1', 'reward-1', 'child-1', 'PENDING', 10, '2026-12-15T04:00:00.000Z');
    legacy.close();

    migrateDeploy(databaseUrl);

    const db = new Database(dbPath, { readonly: true });
    const redemption = db.prepare('SELECT status FROM Redemption WHERE id = ?').get('pending-1') as { status: string };
    const user = db.prepare('SELECT pointsBalance FROM User WHERE id = ?').get('child-1') as { pointsBalance: number };
    db.close();

    assert.equal(redemption.status, 'APPROVED');
    assert.equal(user.pointsBalance, 12);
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
