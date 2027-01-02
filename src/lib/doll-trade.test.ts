import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { loadDollCollection } from './claw/play.ts';

describe('doll trades', { concurrency: 1 }, () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'scorzie-doll-trade-'));
  const dbPath = join(tempDir, 'test.db');
  const databaseUrl = `file:${dbPath}`;

  let prisma: typeof import('./prisma.ts').prisma;
  let createDollTradeForUser: typeof import('./doll-trade.ts').createDollTradeForUser;
  let acceptDollTradeForUser: typeof import('./doll-trade.ts').acceptDollTradeForUser;
  let rejectDollTradeForUser: typeof import('./doll-trade.ts').rejectDollTradeForUser;
  let cancelDollTradeForUser: typeof import('./doll-trade.ts').cancelDollTradeForUser;
  let listOwnedCatchOptions: typeof import('./doll-trade.ts').listOwnedCatchOptions;

  let parentId = '';
  let childA = '';
  let childB = '';

  async function giveDoll(userId: string, dollId: string) {
    const play = await prisma.clawPlay.create({
      data: {
        userId,
        cabinetId: 'family',
        cycleId: `cycle-${userId}-${dollId}-${Math.random().toString(16).slice(2)}`,
        status: 'FINISHED',
        caughtDollId: dollId,
        finishedAt: new Date(),
      },
    });
    return prisma.dollCatch.create({
      data: { userId, dollId, playId: play.id },
    });
  }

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

    const seed = spawnSync(process.execPath, ['scripts/seed-claw-catalog.mjs'], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: databaseUrl },
      encoding: 'utf8',
    });
    if (seed.status !== 0) {
      throw new Error(`seed-claw-catalog failed:\n${seed.stdout}\n${seed.stderr}`);
    }

    ({ prisma } = await import('./prisma.ts'));
    ({
      createDollTradeForUser,
      acceptDollTradeForUser,
      rejectDollTradeForUser,
      cancelDollTradeForUser,
      listOwnedCatchOptions,
    } = await import('./doll-trade.ts'));

    const parent = await prisma.user.create({ data: { name: 'Mom', role: 'PARENT', pin: '1234' } });
    const a = await prisma.user.create({ data: { name: 'Mali', role: 'CHILD' } });
    const b = await prisma.user.create({ data: { name: 'Tonkla', role: 'CHILD' } });
    parentId = parent.id;
    childA = a.id;
    childB = b.id;
  });

  after(async () => {
    await prisma?.$disconnect();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('lists only dolls the sender actually owns and highlights missing variants', async () => {
    await giveDoll(childA, 'strawberry-pink');
    await giveDoll(childA, 'sky-blue');
    await giveDoll(childB, 'strawberry-pink');

    const options = await prisma.$transaction((tx) => listOwnedCatchOptions(tx, childA, childB));
    assert.equal(options.every((option) => option.dollId === 'strawberry-pink' || option.dollId === 'sky-blue'), true);
    assert.equal(options.some((option) => option.dollId === 'sky-blue' && option.theyNeedThis), true);
    assert.equal(options.some((option) => option.dollId === 'strawberry-pink' && option.theyNeedThis), false);
  });

  it('rejects trading with yourself', async () => {
    const owned = await prisma.dollCatch.findFirst({ where: { userId: childA } });
    assert.ok(owned);
    await assert.rejects(
      () =>
        prisma.$transaction((tx) =>
          createDollTradeForUser(tx, childA, {
            toUserId: childA,
            offeredCatchId: owned.id,
            requestedCatchId: owned.id,
          }),
        ),
      /You cannot trade with yourself/,
    );
  });

  it('accepts a swap atomically and keeps collection counts consistent', async () => {
    const offer = await prisma.dollCatch.findFirst({
      where: { userId: childA, dollId: 'sky-blue' },
    });
    const requested = await prisma.dollCatch.findFirst({
      where: { userId: childB, dollId: 'strawberry-pink' },
    });
    assert.ok(offer);
    assert.ok(requested);

    const trade = await prisma.$transaction((tx) =>
      createDollTradeForUser(tx, childA, {
        toUserId: childB,
        offeredCatchId: offer.id,
        requestedCatchId: requested.id,
      }),
    );

    await prisma.$transaction((tx) => acceptDollTradeForUser(tx, childB, trade.id, new Date()));

    const aSky = await prisma.dollCatch.count({ where: { userId: childA, dollId: 'sky-blue' } });
    const bSky = await prisma.dollCatch.count({ where: { userId: childB, dollId: 'sky-blue' } });
    const aPink = await prisma.dollCatch.count({ where: { userId: childA, dollId: 'strawberry-pink' } });
    const bPink = await prisma.dollCatch.count({ where: { userId: childB, dollId: 'strawberry-pink' } });
    assert.equal(aSky, 0);
    assert.equal(bSky, 1);
    assert.equal(aPink, 2);
    assert.equal(bPink, 0);

    const collectionA = await prisma.$transaction((tx) => loadDollCollection(tx, childA));
    const collectionB = await prisma.$transaction((tx) => loadDollCollection(tx, childB));
    assert.equal(collectionA.dolls.find((doll) => doll.dollId === 'sky-blue')?.ownedCount, 0);
    assert.equal(collectionB.dolls.find((doll) => doll.dollId === 'sky-blue')?.ownedCount, 1);

    const history = await prisma.dollTrade.findUnique({ where: { id: trade.id } });
    assert.equal(history?.status, 'ACCEPTED');
    const play = await prisma.clawPlay.findUnique({ where: { id: offer.playId } });
    assert.equal(play?.userId, childA);
  });

  it('blocks a second pending offer of the same catch and re-validates ownership on accept', async () => {
    const peach = await giveDoll(childA, 'peach');
    const mint = await giveDoll(childB, 'mint-green');
    const trade = await prisma.$transaction((tx) =>
      createDollTradeForUser(tx, childA, {
        toUserId: childB,
        offeredCatchId: peach.id,
        requestedCatchId: mint.id,
      }),
    );

    await assert.rejects(
      () =>
        prisma.$transaction((tx) =>
          createDollTradeForUser(tx, childA, {
            toUserId: parentId,
            offeredCatchId: peach.id,
            requestedCatchId: null,
          }),
        ),
      /already in a pending trade/,
    );

    await prisma.dollCatch.update({
      where: { id: peach.id },
      data: { userId: parentId },
    });

    await assert.rejects(
      () => prisma.$transaction((tx) => acceptDollTradeForUser(tx, childB, trade.id, new Date())),
      /no longer available/,
    );

    await prisma.$transaction((tx) => cancelDollTradeForUser(tx, childA, trade.id, new Date()));
    const cancelled = await prisma.dollTrade.findUnique({ where: { id: trade.id } });
    assert.equal(cancelled?.status, 'CANCELLED');
  });

  it('lets the recipient reject a gift of a missing variant', async () => {
    const lavender = await giveDoll(childA, 'lavender');
    const trade = await prisma.$transaction((tx) =>
      createDollTradeForUser(tx, childA, {
        toUserId: childB,
        offeredCatchId: lavender.id,
        requestedCatchId: null,
      }),
    );
    await prisma.$transaction((tx) => rejectDollTradeForUser(tx, childB, trade.id, new Date()));
    const stillOwned = await prisma.dollCatch.findUnique({ where: { id: lavender.id } });
    assert.equal(stillOwned?.userId, childA);
    const rejected = await prisma.dollTrade.findUnique({ where: { id: trade.id } });
    assert.equal(rejected?.status, 'REJECTED');
  });
});
