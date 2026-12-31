import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import Database from 'better-sqlite3';
import { getLocalDateKey, getMissionDateKey, ONE_TIME_DATE_KEY } from './dates.ts';

const HISTORICAL_REDEMPTION_LIMIT = 50;
const MY_MISSION_HISTORY_LIMIT = 20;

const EXPECTED_INDEXES = [
  'Transaction_userId_timestamp_idx',
  'MissionSubmission_missionId_idx',
  'MissionSubmission_submittedAt_idx',
  'Redemption_rewardId_idx',
  'Mission_createdById_idx',
  'Reward_createdById_idx',
  'Reward_proposedById_idx',
];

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

function listIndexes(dbPath: string): string[] {
  const db = new Database(dbPath, { readonly: true });
  const indexes = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'index'")
    .all()
    .map((row) => (row as { name: string }).name);
  db.close();
  return indexes;
}

describe('query indexes and sqlite pragmas', { concurrency: 1 }, () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'scorzie-query-indexes-'));
  const dbPath = join(tempDir, 'test.db');
  const databaseUrl = `file:${dbPath}`;

  after(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('applies the new indexes on a fresh SQLite database', () => {
    migrateDeploy(databaseUrl);
    const indexes = listIndexes(dbPath);
    for (const indexName of EXPECTED_INDEXES) {
      assert.equal(indexes.includes(indexName), true, `missing index ${indexName}`);
    }
  });

  it('re-applies cleanly on an existing SQLite database', () => {
    migrateDeploy(databaseUrl);
    const prepare = spawnSync(process.execPath, ['scripts/prepare-db.mjs'], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: databaseUrl },
      encoding: 'utf8',
    });
    if (prepare.status !== 0) {
      throw new Error(`prepare-db failed:\n${prepare.stdout}\n${prepare.stderr}`);
    }

    const indexes = listIndexes(dbPath);
    for (const indexName of EXPECTED_INDEXES) {
      assert.equal(indexes.includes(indexName), true, `missing index ${indexName}`);
    }
  });
});

describe('existing production-like sqlite migrate', { concurrency: 1 }, () => {
  const sourceDb = '/tmp/scorzie-overview-verify.db';
  const tempDir = mkdtempSync(join(tmpdir(), 'scorzie-existing-db-'));
  const dbPath = join(tempDir, 'prod.db');
  const databaseUrl = `file:${dbPath}`;

  after(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('migrates an existing SQLite file without dropping family data', { skip: !existsSync(sourceDb) }, () => {
    copyFileSync(sourceDb, dbPath);
    const before = new Database(dbPath, { readonly: true });
    const userCount = (before.prepare('SELECT COUNT(*) AS count FROM User').get() as { count: number }).count;
    before.close();

    migrateDeploy(databaseUrl);

    const afterDb = new Database(dbPath, { readonly: true });
    const afterCount = (afterDb.prepare('SELECT COUNT(*) AS count FROM User').get() as { count: number }).count;
    afterDb.close();
    assert.equal(afterCount, userCount);

    const indexes = listIndexes(dbPath);
    for (const indexName of EXPECTED_INDEXES) {
      assert.equal(indexes.includes(indexName), true, `missing index ${indexName}`);
    }
  });
});

describe('bounded reads, sqlite pragmas, and sync cache', { concurrency: 1 }, () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'scorzie-query-perf-'));
  const dbPath = join(tempDir, 'test.db');
  const databaseUrl = `file:${dbPath}`;

  let prisma: typeof import('./prisma.ts').prisma;
  let ensureSqliteReady: typeof import('./prisma.ts').ensureSqliteReady;
  let loadScopedRedemptions: typeof import('./redemption-queries.ts').loadScopedRedemptions;
  let loadManagedMissions: typeof import('./mission-queries.ts').loadManagedMissions;
  let loadMyMissionBoard: typeof import('./mission-queries.ts').loadMyMissionBoard;
  let getSyncVersion: typeof import('./sync-version.ts').getSyncVersion;
  let invalidateSyncVersion: typeof import('./sync-version.ts').invalidateSyncVersion;

  let parentId = '';
  let childId = '';
  let pendingRedemptionId = '';
  let unusedApprovedId = '';
  let dailyMissionId = '';
  let oneTimeMissionId = '';

  before(async () => {
    process.env.DATABASE_URL = databaseUrl;
    migrateDeploy(databaseUrl);

    ({ prisma, ensureSqliteReady } = await import('./prisma.ts'));
    await ensureSqliteReady();
    const redemptionQueries = await import('./redemption-queries.ts');
    const missionQueries = await import('./mission-queries.ts');
    loadScopedRedemptions = redemptionQueries.loadScopedRedemptions;
    loadManagedMissions = missionQueries.loadManagedMissions;
    loadMyMissionBoard = missionQueries.loadMyMissionBoard;
    if (redemptionQueries.HISTORICAL_REDEMPTION_LIMIT !== HISTORICAL_REDEMPTION_LIMIT) {
      throw new Error('Unexpected historical redemption limit');
    }
    if (missionQueries.MY_MISSION_HISTORY_LIMIT !== MY_MISSION_HISTORY_LIMIT) {
      throw new Error('Unexpected mission history limit');
    }
    ({ getSyncVersion, invalidateSyncVersion } = await import('./sync-version.ts'));

    const parent = await prisma.user.create({
      data: { name: 'Parent', role: 'PARENT', pointsBalance: 0 },
    });
    const child = await prisma.user.create({
      data: { name: 'Child', role: 'CHILD', pointsBalance: 40 },
    });
    parentId = parent.id;
    childId = child.id;

    const reward = await prisma.reward.create({
      data: { title: 'Ice cream', pointsCost: 5, isActive: true },
    });

    const pending = await prisma.redemption.create({
      data: {
        rewardId: reward.id,
        userId: child.id,
        status: 'PENDING',
        timestamp: new Date('2026-12-01T00:00:00.000Z'),
      },
    });
    pendingRedemptionId = pending.id;

    const unusedApproved = await prisma.redemption.create({
      data: {
        rewardId: reward.id,
        userId: child.id,
        status: 'APPROVED',
        usedAt: null,
        timestamp: new Date('2026-12-02T00:00:00.000Z'),
      },
    });
    unusedApprovedId = unusedApproved.id;

    for (let index = 0; index < HISTORICAL_REDEMPTION_LIMIT + 8; index += 1) {
      await prisma.redemption.create({
        data: {
          rewardId: reward.id,
          userId: child.id,
          status: index % 2 === 0 ? 'REJECTED' : 'APPROVED',
          usedAt: index % 2 === 0 ? null : new Date(`2026-11-${String((index % 27) + 1).padStart(2, '0')}T00:00:00.000Z`),
          timestamp: new Date(Date.UTC(2026, 10, 1, 0, index)),
        },
      });
    }

    const dailyMission = await prisma.mission.create({
      data: {
        title: 'Brush teeth',
        points: 5,
        frequency: 'DAILY',
        createdById: parent.id,
        assignedUserId: child.id,
      },
    });
    dailyMissionId = dailyMission.id;

    const oneTimeMission = await prisma.mission.create({
      data: {
        title: 'Clean room',
        points: 10,
        frequency: 'ONE_TIME',
        createdById: parent.id,
        assignedUserId: child.id,
        round: 2,
      },
    });
    oneTimeMissionId = oneTimeMission.id;

    const todayKey = getLocalDateKey();
    await prisma.missionSubmission.create({
      data: {
        missionId: dailyMission.id,
        userId: child.id,
        status: 'PENDING',
        dateKey: todayKey,
        round: 1,
        submittedAt: new Date(),
      },
    });

    for (let index = 0; index < MY_MISSION_HISTORY_LIMIT + 5; index += 1) {
      await prisma.missionSubmission.create({
        data: {
          missionId: dailyMission.id,
          userId: child.id,
          status: 'APPROVED',
          dateKey: `2026-11-${String((index % 27) + 1).padStart(2, '0')}`,
          round: 1,
          submittedAt: new Date(Date.UTC(2026, 10, 1, 0, index)),
        },
      });
    }

    await prisma.missionSubmission.create({
      data: {
        missionId: oneTimeMission.id,
        userId: child.id,
        status: 'APPROVED',
        dateKey: ONE_TIME_DATE_KEY,
        round: 1,
        submittedAt: new Date('2026-12-10T00:00:00.000Z'),
      },
    });
    await prisma.missionSubmission.create({
      data: {
        missionId: oneTimeMission.id,
        userId: child.id,
        status: 'PENDING',
        dateKey: getMissionDateKey('ONE_TIME', new Date(), 2),
        round: 2,
        submittedAt: new Date('2026-12-20T00:00:00.000Z'),
      },
    });
  });

  after(async () => {
    await prisma?.$disconnect();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('enables WAL, busy timeout, and FULL synchronous mode', async () => {
    const journal = await prisma.$queryRawUnsafe<Array<{ journal_mode: string }>>('PRAGMA journal_mode');
    const busyTimeout = await prisma.$queryRawUnsafe<Array<{ timeout: number }>>('PRAGMA busy_timeout');
    const synchronous = await prisma.$queryRawUnsafe<Array<{ synchronous: number }>>('PRAGMA synchronous');

    assert.equal(String(journal[0]?.journal_mode).toLowerCase(), 'wal');
    assert.equal(Number(busyTimeout[0]?.timeout), 5000);
    assert.equal(Number(synchronous[0]?.synchronous), 2);
  });

  it('returns every active redemption and caps historical rows', async () => {
    const redemptions = await loadScopedRedemptions(childId);
    const ids = redemptions.map((redemption) => redemption.id);
    const historical = redemptions.filter(
      (redemption) =>
        redemption.status === 'REJECTED' || (redemption.status === 'APPROVED' && redemption.usedAt),
    );

    assert.equal(ids.includes(pendingRedemptionId), true);
    assert.equal(ids.includes(unusedApprovedId), true);
    assert.equal(historical.length, HISTORICAL_REDEMPTION_LIMIT);
    assert.equal(
      redemptions.filter((redemption) => redemption.status === 'PENDING').length,
      1,
    );
    assert.equal(
      redemptions.filter((redemption) => redemption.status === 'APPROVED' && !redemption.usedAt).length,
      1,
    );
  });

  it('loads current-round mission status without every historical submission', async () => {
    const board = await loadMyMissionBoard(childId);
    const todayKey = getLocalDateKey();

    assert.equal(board.history.length, MY_MISSION_HISTORY_LIMIT);
    assert.equal(
      board.currentSubmissions.some(
        (submission) => submission.missionId === dailyMissionId && submission.dateKey === todayKey,
      ),
      true,
    );
    assert.equal(
      board.currentSubmissions.some(
        (submission) => submission.missionId === oneTimeMissionId && submission.round === 2,
      ),
      true,
    );
    assert.equal(
      board.currentSubmissions.some(
        (submission) => submission.missionId === oneTimeMissionId && submission.round === 1,
      ),
      false,
    );
    assert.equal(
      board.currentSubmissions.every((submission) => submission.dateKey === todayKey || submission.round === 2),
      true,
    );
  });

  it('uses grouped counts and current-round submissions for mission management', async () => {
    const missions = await loadManagedMissions({ id: parentId, role: 'PARENT' });
    const daily = missions.find((mission) => mission.id === dailyMissionId);
    const oneTime = missions.find((mission) => mission.id === oneTimeMissionId);

    assert.equal(daily?.frequencyLocked, true);
    assert.equal(oneTime?.frequencyLocked, true);
    assert.equal(oneTime?.submissions.every((submission) => submission.round === 2), true);
    assert.equal(oneTime?.submissions.some((submission) => submission.status === 'PENDING'), true);
    assert.equal(oneTime?.submissions.some((submission) => submission.status === 'APPROVED'), false);
  });

  it('caches the sync version until a write invalidates it', async () => {
    invalidateSyncVersion();
    const first = await getSyncVersion();
    const cached = await getSyncVersion();
    assert.equal(cached, first);

    await prisma.user.update({
      where: { id: childId },
      data: { pointsBalance: 41 },
    });
    const stale = await getSyncVersion();
    assert.equal(stale, first);

    invalidateSyncVersion();
    const fresh = await getSyncVersion();
    assert.notEqual(fresh, first);
  });
});
