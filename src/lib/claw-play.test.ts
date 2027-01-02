import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { CLAW_CABINET_ID, CLAW_PLAY_COST, CLAW_RESET_MS, CLAW_SLOT_COUNT } from './claw/constants.ts';
import { DOLL_CATALOG } from './claw/dolls.ts';

describe('claw machine plays, cabinet resets, and collection', { concurrency: 1 }, () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'scorzie-claw-'));
  const dbPath = join(tempDir, 'test.db');
  const databaseUrl = `file:${dbPath}`;

  let prisma: typeof import('./prisma.ts').prisma;
  let startClawPlayForUser: typeof import('./claw/play.ts').startClawPlayForUser;
  let finishClawPlayForUser: typeof import('./claw/play.ts').finishClawPlayForUser;
  let loadCabinetState: typeof import('./claw/cabinet.ts').loadCabinetState;
  let loadDollCollection: typeof import('./claw/play.ts').loadDollCollection;
  let loadActiveClawPlayId: typeof import('./claw/play.ts').loadActiveClawPlayId;
  let loadFamilyOverview: typeof import('./overview-data.ts').loadFamilyOverview;
  let loadFamilyHistory: typeof import('./overview-data.ts').loadFamilyHistory;

  let childId = '';
  let poorChildId = '';
  const lockTokens = new Map<string, string>();

  async function lockFor(userId: string, cabinetId = 'family') {
    const { acquireCabinetLock } = await import('./claw/lock.ts');
    const lock = await prisma.$transaction((tx) => acquireCabinetLock(tx, cabinetId, userId));
    lockTokens.set(`${userId}:${cabinetId}`, lock.token);
    return lock.token;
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

    ({ prisma } = await import('./prisma.ts'));
    ({ startClawPlayForUser, finishClawPlayForUser, loadDollCollection, loadActiveClawPlayId } = await import('./claw/play.ts'));
    ({ loadCabinetState } = await import('./claw/cabinet.ts'));
    ({ loadFamilyOverview, loadFamilyHistory } = await import('./overview-data.ts'));

    const child = await prisma.user.create({
      data: { name: 'Child', role: 'CHILD', pointsBalance: 40 },
    });
    const poor = await prisma.user.create({
      data: { name: 'Poor', role: 'CHILD', pointsBalance: 5 },
    });
    childId = child.id;
    poorChildId = poor.id;
  });

  after(async () => {
    await prisma?.$disconnect();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('creates an 8-slot cabinet with catalog dolls', async () => {
    const cabinet = await prisma.$transaction((tx) => loadCabinetState(tx));
    assert.equal(cabinet.slots.length, CLAW_SLOT_COUNT);
    assert.equal(cabinet.remainingCount, CLAW_SLOT_COUNT);
    for (const slot of cabinet.slots) {
      assert.equal(DOLL_CATALOG.some((doll) => doll.id === slot.dollId), true);
    }
    const resetMs = new Date(cabinet.resetsAt).getTime() - new Date(cabinet.resetAt).getTime();
    assert.equal(resetMs, CLAW_RESET_MS);
  });

  it('deducts 10 points, writes a ledger row, and rejects insufficient points', async () => {
    const poorToken = await lockFor(poorChildId);
    await assert.rejects(
      () => prisma.$transaction((tx) => startClawPlayForUser(tx, poorChildId, 'family', new Date(), poorToken)),
      /Not enough points/,
    );
    const { releaseCabinetLock } = await import('./claw/lock.ts');
    await prisma.$transaction((tx) => releaseCabinetLock(tx, 'family', poorChildId, poorToken));

    const childToken = await lockFor(childId);
    const started = await prisma.$transaction((tx) =>
      startClawPlayForUser(tx, childId, 'family', new Date(), childToken),
    );
    assert.equal(started.resumed, false);
    assert.equal(started.pointsBalance, 30);

    const user = await prisma.user.findUnique({ where: { id: childId } });
    assert.equal(user?.pointsBalance, 30);

    const ledger = await prisma.transaction.findMany({ where: { userId: childId } });
    assert.equal(ledger.length, 1);
    assert.equal(ledger[0]?.amount, -CLAW_PLAY_COST);
    assert.equal(ledger[0]?.reason, 'Claw machine play');

    const resumed = await prisma.$transaction((tx) =>
      startClawPlayForUser(tx, childId, 'family', new Date(), lockTokens.get(`${childId}:family`)),
    );
    assert.equal(resumed.playId, started.playId);
    assert.equal(resumed.resumed, true);
    assert.equal(resumed.pointsBalance, 30);
    assert.equal(await prisma.$transaction((tx) => loadActiveClawPlayId(tx, childId)), started.playId);

    const missed = await prisma.$transaction((tx) =>
      finishClawPlayForUser(tx, childId, started.playId, null, new Date(), lockTokens.get(`${childId}:family`)),
    );
    assert.equal(missed.caught, null);
    assert.equal(await prisma.$transaction((tx) => loadActiveClawPlayId(tx, childId)), null);
  });

  it('adds a caught doll to the collection without awarding points', async () => {
    const started = await prisma.$transaction((tx) =>
      startClawPlayForUser(tx, childId, 'family', new Date(), lockTokens.get(`${childId}:family`)),
    );
    const slot = started.cabinet.slots.find((item) => !item.caught);
    assert.ok(slot);

    const finished = await prisma.$transaction((tx) =>
      finishClawPlayForUser(
        tx,
        childId,
        started.playId,
        slot.slotIndex,
        new Date(),
        lockTokens.get(`${childId}:family`),
      ),
    );
    assert.equal(finished.caught?.dollId, slot.dollId);
    assert.equal(finished.caught?.isNew, true);
    assert.equal(finished.cabinet.remainingCount, CLAW_SLOT_COUNT - 1);

    const user = await prisma.user.findUnique({ where: { id: childId } });
    assert.equal(user?.pointsBalance, 20);

    const collection = await prisma.$transaction((tx) => loadDollCollection(tx, childId));
    assert.equal(collection.totalCaught, 1);
    assert.equal(collection.uniqueOwned, 1);
    assert.equal(collection.catalogSize, DOLL_CATALOG.length);

    const persistedCatch = await prisma.dollCatch.findFirst({
      where: { userId: childId, dollId: slot.dollId },
    });
    assert.ok(persistedCatch);

    const persistedSlot = await prisma.clawCabinetSlot.findFirst({
      where: { slotIndex: slot.slotIndex, cycleId: started.cabinet.cycleId },
    });
    assert.equal(persistedSlot?.caught, true);
    assert.equal(persistedSlot?.caughtById, childId);
  });

  it('does not respawn a caught slot when the cabinet is loaded again', async () => {
    const beforeReload = await prisma.$transaction((tx) => loadCabinetState(tx));
    const caughtSlots = beforeReload.slots.filter((item) => item.caught);
    assert.equal(caughtSlots.length >= 1, true);

    const reloaded = await prisma.$transaction((tx) => loadCabinetState(tx));
    assert.equal(reloaded.cycleId, beforeReload.cycleId);
    assert.equal(reloaded.remainingCount, beforeReload.remainingCount);
    for (const slot of caughtSlots) {
      const reloadedSlot = reloaded.slots.find((item) => item.slotIndex === slot.slotIndex);
      assert.equal(reloadedSlot?.caught, true);
      assert.equal(reloadedSlot?.dollId, slot.dollId);
    }

    const collection = await prisma.$transaction((tx) => loadDollCollection(tx, childId));
    assert.equal(collection.totalCaught >= 1, true);
  });

  it('refills immediately after the last doll is caught', async () => {
    const cabinet = await prisma.$transaction((tx) => loadCabinetState(tx));
    for (const slot of cabinet.slots.filter((item) => !item.caught)) {
      await prisma.user.update({
        where: { id: childId },
        data: { pointsBalance: { increment: CLAW_PLAY_COST } },
      });
      const started = await prisma.$transaction((tx) =>
        startClawPlayForUser(tx, childId, 'family', new Date(), lockTokens.get(`${childId}:family`)),
      );
      await prisma.$transaction((tx) =>
        finishClawPlayForUser(
          tx,
          childId,
          started.playId,
          slot.slotIndex,
          new Date(),
          lockTokens.get(`${childId}:family`),
        ),
      );
    }

    const refilled = await prisma.$transaction((tx) => loadCabinetState(tx));
    assert.equal(refilled.remainingCount, CLAW_SLOT_COUNT);
    assert.notEqual(refilled.cycleId, cabinet.cycleId);
  });

  it('auto-resets the cabinet after 3 hours even if dolls remain', async () => {
    const before = await prisma.$transaction((tx) => loadCabinetState(tx));
    const stillWaiting = new Date(new Date(before.resetsAt).getTime() - 1000);
    const unchanged = await prisma.$transaction((tx) => loadCabinetState(tx, CLAW_CABINET_ID, stillWaiting));
    assert.equal(unchanged.cycleId, before.cycleId);

    const later = new Date(new Date(before.resetsAt).getTime() + 1000);
    const afterReset = await prisma.$transaction((tx) => loadCabinetState(tx, CLAW_CABINET_ID, later));
    assert.notEqual(afterReset.cycleId, before.cycleId);
    assert.equal(afterReset.remainingCount, CLAW_SLOT_COUNT);
    assert.equal(afterReset.slots.every((slot) => !slot.caught), true);

    const resetMs = new Date(afterReset.resetsAt).getTime() - new Date(afterReset.resetAt).getTime();
    assert.equal(resetMs, CLAW_RESET_MS);
  });

  it('counts claw plays in overview spent points and combined history', async () => {
    const monthKey = new Date().toISOString().slice(0, 7);
    const overview = await loadFamilyOverview(monthKey);
    const today = overview.days.find((day) => day.dateKey === overview.todayKey);
    const childSummary = today?.members.find((member) => member.userId === childId);
    assert.equal((childSummary?.pointsSpent ?? 0) >= CLAW_PLAY_COST, true);

    const history = await loadFamilyHistory({
      month: monthKey,
      date: null,
      calendarMember: null,
      member: childId,
      status: 'ALL',
      missionType: 'ALL',
      sort: 'date-desc',
      page: 1,
    });
    assert.equal(history.items.some((item) => item.kind === 'claw'), true);
  });

  it('charges each cabinet price and stores the amount on the play', async () => {
    const { createCabinet } = await import('./claw/admin.ts');
    const extra = await prisma.user.create({
      data: { name: 'Priced', role: 'CHILD', pointsBalance: 40 },
    });
    const cabinet = await prisma.$transaction((tx) =>
      createCabinet(tx, {
        nameEn: 'Bunny Cabinet',
        nameTh: 'ตู้กระต่าย',
        collectionId: 'teddy-bear',
        playCost: 15,
        isOpen: true,
        displayOrder: 2,
      }),
    );

    const extraToken = await lockFor(extra.id, cabinet.id);
    const started = await prisma.$transaction((tx) =>
      startClawPlayForUser(tx, extra.id, cabinet.id, new Date(), extraToken),
    );
    assert.equal(started.pointsBalance, 25);
    const play = await prisma.clawPlay.findUnique({ where: { id: started.playId } });
    assert.equal(play?.playCost, 15);
    assert.equal(play?.cabinetId, cabinet.id);

    const ledger = await prisma.transaction.findMany({ where: { userId: extra.id } });
    assert.equal(ledger[0]?.amount, -15);

    await prisma.$transaction((tx) =>
      finishClawPlayForUser(tx, extra.id, started.playId, null, new Date(), extraToken),
    );
  });

  it('hides closed cabinets from players and blocks plays server-side', async () => {
    const { createCabinet, updateCabinet, listOpenCabinetCards } = await Promise.all([
      import('./claw/admin.ts'),
      import('./claw/cabinet.ts'),
    ]).then(([admin, cabinet]) => ({ ...admin, ...cabinet }));

    const closed = await prisma.$transaction((tx) =>
      createCabinet(tx, {
        nameEn: 'Closed Cabinet',
        nameTh: 'ตู้ปิด',
        collectionId: 'teddy-bear',
        playCost: 10,
        isOpen: false,
      }),
    );

    const cards = await prisma.$transaction((tx) => listOpenCabinetCards(tx, childId));
    assert.equal(cards.some((card) => card.id === closed.id), false);

    const player = await prisma.user.create({
      data: { name: 'ClosedPlay', role: 'CHILD', pointsBalance: 30 },
    });
    await assert.rejects(
      () => prisma.$transaction((tx) => startClawPlayForUser(tx, player.id, closed.id, new Date(), 'no-lock')),
      /Cabinet is closed/,
    );

    await prisma.$transaction((tx) =>
      updateCabinet(tx, closed.id, {
        nameEn: 'Closed Cabinet',
        nameTh: 'ตู้ปิด',
        collectionId: 'teddy-bear',
        playCost: 10,
        isOpen: true,
      }),
    );
    const opened = await prisma.$transaction((tx) => listOpenCabinetCards(tx, childId));
    assert.equal(opened.some((card) => card.id === closed.id), true);
  });

  it('locks a cabinet to one player and lets the same user reclaim it from another tab', async () => {
    const {
      acquireCabinetLock,
      heartbeatCabinetLock,
      releaseCabinetLock,
      forceReleaseCabinetLock,
      readCabinetLock,
    } = await import('./claw/lock.ts');
    const other = await prisma.user.create({
      data: { name: 'Nid', role: 'CHILD', pointsBalance: 40 },
    });

    const first = await prisma.$transaction((tx) => acquireCabinetLock(tx, 'family', childId));
    const view = await prisma.$transaction((tx) => readCabinetLock(tx, 'family', other.id));
    assert.equal(view?.heldByYou, false);
    await assert.rejects(
      () => prisma.$transaction((tx) => acquireCabinetLock(tx, 'family', other.id)),
      /someone else/,
    );
    await assert.rejects(
      () => prisma.$transaction((tx) => startClawPlayForUser(tx, other.id, 'family', new Date(), 'nope')),
      /Cabinet lock required/,
    );

    const second = await prisma.$transaction((tx) => acquireCabinetLock(tx, 'family', childId));
    assert.notEqual(first.token, second.token);
    await assert.rejects(
      () => prisma.$transaction((tx) => heartbeatCabinetLock(tx, 'family', childId, first.token)),
      /Cabinet lock lost/,
    );

    await prisma.$transaction((tx) => releaseCabinetLock(tx, 'family', childId, second.token));
    const taken = await prisma.$transaction((tx) => acquireCabinetLock(tx, 'family', other.id));
    assert.equal(taken.cabinetId, 'family');
    await prisma.$transaction((tx) => forceReleaseCabinetLock(tx, 'family'));
    const cleared = await prisma.$transaction((tx) => readCabinetLock(tx, 'family', childId));
    assert.equal(cleared, null);
  });
});
