import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';

describe('points balance guards', { concurrency: 1 }, () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'scorzie-points-'));
  const dbPath = join(tempDir, 'test.db');
  const databaseUrl = `file:${dbPath}`;

  let prisma: typeof import('./prisma.ts').prisma;
  let decrementUserPointsIfEnough: typeof import('./points.ts').decrementUserPointsIfEnough;
  let incrementUserPoints: typeof import('./points.ts').incrementUserPoints;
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
    ({ decrementUserPointsIfEnough, incrementUserPoints } = await import('./points.ts'));

    const child = await prisma.user.create({
      data: { name: 'Child', role: 'CHILD', pointsBalance: 5 },
    });
    childId = child.id;
  });

  after(async () => {
    await prisma.$disconnect();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('refuses a deduction that would drive the balance below zero', async () => {
    await assert.rejects(
      () => decrementUserPointsIfEnough(prisma, childId, 6),
      /Not enough points/,
    );

    const unchanged = await prisma.user.findUniqueOrThrow({ where: { id: childId } });
    assert.equal(unchanged.pointsBalance, 5);
  });

  it('applies a deduction that stays within the current balance', async () => {
    await decrementUserPointsIfEnough(prisma, childId, 5);
    const emptied = await prisma.user.findUniqueOrThrow({ where: { id: childId } });
    assert.equal(emptied.pointsBalance, 0);

    await incrementUserPoints(prisma, childId, 3);
    const restored = await prisma.user.findUniqueOrThrow({ where: { id: childId } });
    assert.equal(restored.pointsBalance, 3);
  });
});
