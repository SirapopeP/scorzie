import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';

describe('legacy redemption pointsCost backfill', { concurrency: 1 }, () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'scorzie-redemption-points-'));
  const dbPath = join(tempDir, 'test.db');
  const databaseUrl = `file:${dbPath}`;

  let prisma: typeof import('./prisma.ts').prisma;
  let backfillLegacyRedemptionPoints: typeof import('./backfill-redemption-points.ts').backfillLegacyRedemptionPoints;
  let redemptionId = '';
  let childId = '';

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
    ({ backfillLegacyRedemptionPoints } = await import('./backfill-redemption-points.ts'));

    const parent = await prisma.user.create({
      data: { name: 'Parent', role: 'PARENT', pointsBalance: 0 },
    });
    const child = await prisma.user.create({
      data: { name: 'Child', role: 'CHILD', pointsBalance: 20 },
    });
    childId = child.id;

    const reward = await prisma.reward.create({
      data: { title: 'Snack', pointsCost: 1000, isActive: true },
    });

    const timestamp = new Date('2026-12-15T04:00:00.000Z');
    const redemption = await prisma.redemption.create({
      data: {
        rewardId: reward.id,
        userId: child.id,
        status: 'PENDING',
        pointsCost: null,
        timestamp,
      },
    });
    redemptionId = redemption.id;

    await prisma.transaction.create({
      data: {
        userId: child.id,
        createdById: child.id,
        amount: -10,
        reason: 'Requested reward: Snack',
        timestamp,
      },
    });

    void parent;
  });

  after(async () => {
    await prisma?.$disconnect();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('fills pointsCost from the original request transaction without changing balances', async () => {
    const beforeUser = await prisma.user.findUniqueOrThrow({ where: { id: childId } });
    const firstRun = await backfillLegacyRedemptionPoints();
    assert.equal(firstRun.updated, 1);

    const redemption = await prisma.redemption.findUniqueOrThrow({ where: { id: redemptionId } });
    const afterUser = await prisma.user.findUniqueOrThrow({ where: { id: childId } });
    assert.equal(redemption.pointsCost, 10);
    assert.equal(afterUser.pointsBalance, beforeUser.pointsBalance);

    const secondRun = await backfillLegacyRedemptionPoints();
    assert.deepEqual(secondRun, { scanned: 0, updated: 0 });
  });
});
