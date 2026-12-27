import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import {
  applyAwardedPointsResolution,
  resolveApprovedAwardedPoints,
} from './awarded-points.ts';

const MONTH_KEY = '2026-12';
const DATE_KEY = '2026-12-15';
const REVIEWED_AT = new Date('2026-12-15T04:00:00.000Z');

describe('awarded points resolution', () => {
  it('uses a stored awardedPoints value even when mission points later change', () => {
    const unused = [
      {
        amount: 5,
        createdById: 'parent-1',
        timestamp: REVIEWED_AT,
      },
    ];

    assert.equal(
      resolveApprovedAwardedPoints(
        {
          status: 'APPROVED',
          awardedPoints: 7,
          reviewedAt: REVIEWED_AT,
          reviewedById: 'parent-1',
          mission: { points: 1000 },
        },
        unused,
      ),
      7,
    );
    assert.equal(unused.length, 1);
  });

  it('resolves a legacy NULL awardedPoints row from the matching approval transaction', () => {
    const resolved = applyAwardedPointsResolution(
      [
        {
          status: 'APPROVED',
          awardedPoints: null,
          reviewedAt: REVIEWED_AT,
          reviewedById: 'parent-1',
          mission: { points: 1000 },
        },
      ],
      [
        {
          amount: 5,
          createdById: 'parent-1',
          timestamp: REVIEWED_AT,
        },
      ],
    );

    assert.equal(resolved[0]?.awardedPoints, 5);
  });

  it('falls back to mission points only when no matching transaction exists', () => {
    const resolved = applyAwardedPointsResolution(
      [
        {
          status: 'APPROVED',
          awardedPoints: null,
          reviewedAt: REVIEWED_AT,
          reviewedById: 'parent-1',
          mission: { points: 9 },
        },
      ],
      [],
    );

    assert.equal(resolved[0]?.awardedPoints, 9);
  });
});

describe('overview awarded points and backfill', { concurrency: 1 }, () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'scorzie-awarded-points-'));
  const dbPath = join(tempDir, 'test.db');
  const databaseUrl = `file:${dbPath}`;

  let prisma: typeof import('./prisma.ts').prisma;
  let loadFamilyOverview: typeof import('./overview-data.ts').loadFamilyOverview;
  let loadFamilyHistory: typeof import('./overview-data.ts').loadFamilyHistory;
  let backfillLegacyAwardedPoints: typeof import('./backfill-awarded-points.ts').backfillLegacyAwardedPoints;
  let attachAwardedPointsForUser: typeof import('./awarded-points-resolve.ts').attachAwardedPointsForUser;

  let parentId = '';
  let childId = '';
  let dailyMissionId = '';
  let oneTimeMissionId = '';
  let storedMissionId = '';
  let legacyDailySubmissionId = '';
  let storedSubmissionId = '';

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
    ({ loadFamilyOverview, loadFamilyHistory } = await import('./overview-data.ts'));
    ({ backfillLegacyAwardedPoints } = await import('./backfill-awarded-points.ts'));
    ({ attachAwardedPointsForUser } = await import('./awarded-points-resolve.ts'));

    const parent = await prisma.user.create({
      data: { name: 'Parent', role: 'PARENT', pointsBalance: 0 },
    });
    const child = await prisma.user.create({
      data: { name: 'Child', role: 'CHILD', pointsBalance: 12 },
    });
    parentId = parent.id;
    childId = child.id;

    const dailyMission = await prisma.mission.create({
      data: {
        title: 'Brush teeth',
        points: 1000,
        frequency: 'DAILY',
        createdById: parentId,
        assignedUserId: childId,
        createdAt: new Date('2026-12-01T00:00:00.000Z'),
      },
    });
    const oneTimeMission = await prisma.mission.create({
      data: {
        title: 'Clean room',
        points: 1000,
        frequency: 'ONE_TIME',
        createdById: parentId,
        assignedUserId: childId,
        createdAt: new Date('2026-12-01T00:00:00.000Z'),
      },
    });
    const storedMission = await prisma.mission.create({
      data: {
        title: 'Read a book',
        points: 1000,
        frequency: 'DAILY',
        createdById: parentId,
        assignedUserId: childId,
        createdAt: new Date('2026-12-01T00:00:00.000Z'),
      },
    });
    dailyMissionId = dailyMission.id;
    oneTimeMissionId = oneTimeMission.id;
    storedMissionId = storedMission.id;

    const submittedAt = new Date('2026-12-15T03:50:00.000Z');
    const legacyDaily = await prisma.missionSubmission.create({
      data: {
        missionId: dailyMissionId,
        userId: childId,
        status: 'APPROVED',
        reviewedById: parentId,
        reviewedAt: REVIEWED_AT,
        submittedAt,
        awardedPoints: null,
        dateKey: DATE_KEY,
      },
    });
    legacyDailySubmissionId = legacyDaily.id;

    await prisma.missionSubmission.create({
      data: {
        missionId: oneTimeMissionId,
        userId: childId,
        status: 'APPROVED',
        reviewedById: parentId,
        reviewedAt: new Date('2026-12-15T05:00:00.000Z'),
        submittedAt: new Date('2026-12-15T04:50:00.000Z'),
        awardedPoints: null,
        dateKey: 'ONCE',
      },
    });

    const stored = await prisma.missionSubmission.create({
      data: {
        missionId: storedMissionId,
        userId: childId,
        status: 'APPROVED',
        reviewedById: parentId,
        reviewedAt: new Date('2026-12-15T06:00:00.000Z'),
        submittedAt: new Date('2026-12-15T05:50:00.000Z'),
        awardedPoints: 7,
        dateKey: DATE_KEY,
      },
    });
    storedSubmissionId = stored.id;

    await prisma.transaction.create({
      data: {
        userId: childId,
        createdById: parentId,
        amount: 5,
        reason: 'Mission approved: Brush teeth',
        timestamp: REVIEWED_AT,
      },
    });
    await prisma.transaction.create({
      data: {
        userId: childId,
        createdById: parentId,
        amount: 5,
        reason: 'Mission approved: Clean room',
        timestamp: new Date('2026-12-15T05:00:00.000Z'),
      },
    });
    await prisma.transaction.create({
      data: {
        userId: childId,
        createdById: parentId,
        amount: 7,
        reason: 'Mission approved: Read a book',
        timestamp: new Date('2026-12-15T06:00:00.000Z'),
      },
    });
  });

  after(async () => {
    await prisma?.$disconnect();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('renders +5 for a legacy APPROVED row after mission points were edited to 1000', async () => {
    const overview = await loadFamilyOverview(MONTH_KEY);
    const day = overview.days.find((item) => item.dateKey === DATE_KEY);
    const summary = day?.members.find((member) => member.userId === childId);
    const trend = overview.dailyTrend.find((item) => item.dateKey === DATE_KEY);

    assert.equal(summary?.pointsEarned, 17);
    assert.equal(trend?.pointsByUser[childId], 17);
    assert.equal(summary?.dailyCompleted, 2);
    assert.equal(summary?.oneTimeCompleted, 1);

    const history = await loadFamilyHistory({
      month: MONTH_KEY,
      date: null,
      calendarMember: null,
      member: childId,
      status: 'APPROVED',
      missionType: 'ALL',
      sort: 'date-desc',
      page: 1,
    });
    const missionItems = history.items.filter((item) => item.kind === 'mission');
    const legacyDaily = missionItems.find((item) => item.id === legacyDailySubmissionId);
    const stored = missionItems.find((item) => item.id === storedSubmissionId);
    const oneTime = missionItems.find((item) => item.mission.title === 'Clean room');

    assert.equal(legacyDaily?.awardedPoints, 5);
    assert.equal(oneTime?.awardedPoints, 5);
    assert.equal(stored?.awardedPoints, 7);
    assert.equal(legacyDaily?.mission.points, 1000);

    const sortedDesc = await loadFamilyHistory({
      month: MONTH_KEY,
      date: null,
      calendarMember: null,
      member: childId,
      status: 'APPROVED',
      missionType: 'ALL',
      sort: 'points-desc',
      page: 1,
    });
    assert.deepEqual(
      sortedDesc.items.map((item) => (item.kind === 'mission' ? item.awardedPoints : null)),
      [7, 5, 5],
    );

    const sortedAsc = await loadFamilyHistory({
      month: MONTH_KEY,
      date: null,
      calendarMember: null,
      member: childId,
      status: 'APPROVED',
      missionType: 'ALL',
      sort: 'points-asc',
      page: 1,
    });
    assert.deepEqual(
      sortedAsc.items.map((item) => (item.kind === 'mission' ? item.awardedPoints : null)),
      [5, 5, 7],
    );

    const dashboardHistory = await attachAwardedPointsForUser(childId, [
      {
        id: legacyDailySubmissionId,
        status: 'APPROVED',
        userId: childId,
        reviewedAt: REVIEWED_AT,
        reviewedById: parentId,
        awardedPoints: null,
        submittedAt: new Date('2026-12-15T03:50:00.000Z'),
        mission: { title: 'Brush teeth', points: 1000 },
      },
    ]);
    assert.equal(dashboardHistory[0]?.awardedPoints, 5);
  });

  it('keeps using a stored awardedPoints value after mission points change', async () => {
    await prisma.mission.update({
      where: { id: storedMissionId },
      data: { points: 1000 },
    });

    const history = await loadFamilyHistory({
      month: MONTH_KEY,
      date: DATE_KEY,
      calendarMember: null,
      member: childId,
      status: 'APPROVED',
      missionType: 'DAILY',
      sort: 'date-desc',
      page: 1,
    });
    const stored = history.items.find((item) => item.kind === 'mission' && item.id === storedSubmissionId);
    assert.equal(stored?.kind === 'mission' ? stored.awardedPoints : null, 7);
  });

  it('backfills awardedPoints from the matching transaction without touching balances', async () => {
    const beforeUser = await prisma.user.findUniqueOrThrow({ where: { id: childId } });
    const beforeTransactions = await prisma.transaction.findMany({
      where: { userId: childId },
      orderBy: { timestamp: 'asc' },
    });

    const firstRun = await backfillLegacyAwardedPoints();
    assert.equal(firstRun.updated, 2);

    const legacyDaily = await prisma.missionSubmission.findUniqueOrThrow({
      where: { id: legacyDailySubmissionId },
    });
    const oneTime = await prisma.missionSubmission.findFirstOrThrow({
      where: { missionId: oneTimeMissionId, userId: childId },
    });
    const stored = await prisma.missionSubmission.findUniqueOrThrow({
      where: { id: storedSubmissionId },
    });
    const afterUser = await prisma.user.findUniqueOrThrow({ where: { id: childId } });
    const afterTransactions = await prisma.transaction.findMany({
      where: { userId: childId },
      orderBy: { timestamp: 'asc' },
    });

    assert.equal(legacyDaily.awardedPoints, 5);
    assert.equal(oneTime.awardedPoints, 5);
    assert.equal(stored.awardedPoints, 7);
    assert.equal(afterUser.pointsBalance, beforeUser.pointsBalance);
    assert.equal(afterUser.pointsBalance, 12);
    assert.deepEqual(
      afterTransactions.map((transaction) => ({
        id: transaction.id,
        amount: transaction.amount,
        reason: transaction.reason,
      })),
      beforeTransactions.map((transaction) => ({
        id: transaction.id,
        amount: transaction.amount,
        reason: transaction.reason,
      })),
    );

    const secondRun = await backfillLegacyAwardedPoints();
    assert.deepEqual(secondRun, { scanned: 0, updated: 0 });

    const afterSecond = await prisma.missionSubmission.findUniqueOrThrow({
      where: { id: legacyDailySubmissionId },
    });
    const userAfterSecond = await prisma.user.findUniqueOrThrow({ where: { id: childId } });
    assert.equal(afterSecond.awardedPoints, 5);
    assert.equal(userAfterSecond.pointsBalance, 12);

    await prisma.missionSubmission.updateMany({
      where: {
        userId: childId,
        status: 'APPROVED',
        awardedPoints: 5,
      },
      data: { awardedPoints: null },
    });

    const scriptRun = spawnSync(process.execPath, ['scripts/backfill-awarded-points.mjs'], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: databaseUrl },
      encoding: 'utf8',
    });
    assert.equal(scriptRun.status, 0, scriptRun.stderr);

    const scriptDaily = await prisma.missionSubmission.findUniqueOrThrow({
      where: { id: legacyDailySubmissionId },
    });
    const scriptUser = await prisma.user.findUniqueOrThrow({ where: { id: childId } });
    assert.equal(scriptDaily.awardedPoints, 5);
    assert.equal(scriptUser.pointsBalance, 12);

    const scriptNoop = spawnSync(process.execPath, ['scripts/backfill-awarded-points.mjs'], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: databaseUrl },
      encoding: 'utf8',
    });
    assert.equal(scriptNoop.status, 0, scriptNoop.stderr);
    assert.match(scriptNoop.stdout, /no legacy APPROVED rows/);
  });
});
