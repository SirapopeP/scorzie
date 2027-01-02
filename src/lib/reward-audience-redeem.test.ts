import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';

describe('coupon audience redeem enforcement', { concurrency: 1 }, () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'scorzie-coupon-audience-redeem-'));
  const dbPath = join(tempDir, 'test.db');
  const databaseUrl = `file:${dbPath}`;

  let prisma: typeof import('./prisma.ts').prisma;
  let redeemRewardForUser: typeof import('./redemption-store.ts').redeemRewardForUser;
  let markRedemptionUsedForActor: typeof import('./redemption-store.ts').markRedemptionUsedForActor;
  let rewardAudienceWhereForViewer: typeof import('./reward-audience.ts').rewardAudienceWhereForViewer;

  let parentId = '';
  let childAId = '';
  let childBId = '';
  let iceCreamId = '';
  let massageId = '';
  let movieId = '';
  let specificId = '';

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
    ({ redeemRewardForUser, markRedemptionUsedForActor } = await import('./redemption-store.ts'));
    ({ rewardAudienceWhereForViewer } = await import('./reward-audience.ts'));

    const parent = await prisma.user.create({
      data: { name: 'Mom', role: 'PARENT', pointsBalance: 40 },
    });
    const childA = await prisma.user.create({
      data: { name: 'Kid A', role: 'CHILD', pointsBalance: 40 },
    });
    const childB = await prisma.user.create({
      data: { name: 'Kid B', role: 'CHILD', pointsBalance: 40 },
    });
    parentId = parent.id;
    childAId = childA.id;
    childBId = childB.id;

    const iceCream = await prisma.reward.create({
      data: { title: 'Ice cream', pointsCost: 10, isActive: true, audience: 'ALL_CHILDREN' },
    });
    const massage = await prisma.reward.create({
      data: { title: 'Back massage', pointsCost: 10, isActive: true, audience: 'ALL_PARENTS' },
    });
    const movie = await prisma.reward.create({
      data: { title: 'Movie night', pointsCost: 10, isActive: true, audience: 'EVERYONE' },
    });
    const specific = await prisma.reward.create({
      data: {
        title: 'Beach trip',
        pointsCost: 10,
        isActive: true,
        audience: 'SPECIFIC',
        audienceMembers: { create: [{ userId: childA.id }] },
      },
    });
    iceCreamId = iceCream.id;
    massageId = massage.id;
    movieId = movie.id;
    specificId = specific.id;
  });

  after(async () => {
    await prisma?.$disconnect();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('lists only shop coupons whose audience includes the viewer', async () => {
    const childShop = await prisma.reward.findMany({
      where: { isActive: true, ...rewardAudienceWhereForViewer({ id: childAId, role: 'CHILD' }) },
      select: { title: true },
      orderBy: { title: 'asc' },
    });
    const parentShop = await prisma.reward.findMany({
      where: { isActive: true, ...rewardAudienceWhereForViewer({ id: parentId, role: 'PARENT' }) },
      select: { title: true },
      orderBy: { title: 'asc' },
    });
    const otherChildShop = await prisma.reward.findMany({
      where: { isActive: true, ...rewardAudienceWhereForViewer({ id: childBId, role: 'CHILD' }) },
      select: { title: true },
      orderBy: { title: 'asc' },
    });

    assert.deepEqual(
      childShop.map((reward) => reward.title),
      ['Beach trip', 'Ice cream', 'Movie night'],
    );
    assert.deepEqual(
      parentShop.map((reward) => reward.title),
      ['Back massage', 'Movie night'],
    );
    assert.deepEqual(
      otherChildShop.map((reward) => reward.title),
      ['Ice cream', 'Movie night'],
    );
  });

  it('rejects redeem when the viewer is outside the coupon audience', async () => {
    await assert.rejects(() => redeemRewardForUser(parentId, iceCreamId), /not for you/);
    await assert.rejects(() => redeemRewardForUser(childAId, massageId), /not for you/);
    await assert.rejects(() => redeemRewardForUser(childBId, specificId), /not for you/);

    const parent = await prisma.user.findUniqueOrThrow({ where: { id: parentId } });
    const childA = await prisma.user.findUniqueOrThrow({ where: { id: childAId } });
    assert.equal(parent.pointsBalance, 40);
    assert.equal(childA.pointsBalance, 40);
  });

  it('lets an audience member redeem, and keeps wallet use after the audience later changes', async () => {
    const redeemed = await redeemRewardForUser(childAId, iceCreamId);
    await prisma.reward.update({
      where: { id: iceCreamId },
      data: { audience: 'ALL_PARENTS' },
    });

    await assert.rejects(() => redeemRewardForUser(childAId, iceCreamId), /not for you/);
    const used = await markRedemptionUsedForActor({ id: childAId, role: 'CHILD' }, redeemed.redemptionId);
    assert.equal(used.rewardTitle, 'Ice cream');

    const movie = await redeemRewardForUser(parentId, movieId);
    assert.equal(movie.rewardTitle, 'Movie night');
  });
});
