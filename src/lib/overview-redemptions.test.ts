import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import type { OverviewFilters } from './overview-shared.ts';

const MONTH_KEY = '2026-12';
const DATE_KEY = '2026-12-15';
const OTHER_DATE_KEY = '2026-12-16';

function baseFilters(overrides: Partial<OverviewFilters> = {}): OverviewFilters {
  return {
    month: MONTH_KEY,
    date: null,
    calendarMember: null,
    member: null,
    status: 'ALL',
    missionType: 'ALL',
    sort: 'date-desc',
    page: 1,
    ...overrides,
  };
}

describe('overview spent points and combined reward history', { concurrency: 1 }, () => {
  const tempDir = mkdtempSync(join(tmpdir(), 'scorzie-overview-redemptions-'));
  const dbPath = join(tempDir, 'test.db');
  const databaseUrl = `file:${dbPath}`;

  let prisma: typeof import('./prisma.ts').prisma;
  let loadFamilyOverview: typeof import('./overview-data.ts').loadFamilyOverview;
  let loadFamilyHistory: typeof import('./overview-data.ts').loadFamilyHistory;

  let parentId = '';
  let childId = '';
  let pendingRedemptionId = '';
  let approvedRedemptionId = '';
  let usedRedemptionId = '';
  let rejectedRedemptionId = '';
  let spendOnlyRedemptionId = '';
  let approvedMissionId = '';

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

    const parent = await prisma.user.create({
      data: { name: 'Parent', role: 'PARENT', pointsBalance: 0 },
    });
    const child = await prisma.user.create({
      data: { name: 'Child', role: 'CHILD', pointsBalance: 40 },
    });
    parentId = parent.id;
    childId = child.id;

    const mission = await prisma.mission.create({
      data: {
        title: 'Brush teeth',
        points: 25,
        frequency: 'DAILY',
        createdById: parentId,
        assignedUserId: childId,
        createdAt: new Date('2026-12-01T00:00:00.000Z'),
      },
    });
    const submission = await prisma.missionSubmission.create({
      data: {
        missionId: mission.id,
        userId: childId,
        status: 'APPROVED',
        reviewedById: parentId,
        reviewedAt: new Date('2026-12-15T04:00:00.000Z'),
        submittedAt: new Date('2026-12-15T03:50:00.000Z'),
        awardedPoints: 25,
        dateKey: DATE_KEY,
      },
    });
    approvedMissionId = submission.id;

    const snack = await prisma.reward.create({
      data: { title: 'Ice cream', pointsCost: 50, isActive: true },
    });
    const movie = await prisma.reward.create({
      data: { title: 'Movie night', pointsCost: 30, isActive: true },
    });
    const edited = await prisma.reward.create({
      data: { title: 'Edited snack', pointsCost: 999, isActive: true },
    });

    const pending = await prisma.redemption.create({
      data: {
        rewardId: snack.id,
        userId: childId,
        status: 'PENDING',
        pointsCost: 50,
        timestamp: new Date('2026-12-15T05:00:00.000Z'),
      },
    });
    pendingRedemptionId = pending.id;

    const approved = await prisma.redemption.create({
      data: {
        rewardId: movie.id,
        userId: childId,
        status: 'APPROVED',
        pointsCost: 30,
        timestamp: new Date('2026-12-15T06:00:00.000Z'),
      },
    });
    approvedRedemptionId = approved.id;

    const used = await prisma.redemption.create({
      data: {
        rewardId: snack.id,
        userId: parentId,
        status: 'APPROVED',
        pointsCost: 20,
        usedAt: new Date('2026-12-15T08:00:00.000Z'),
        usedById: parentId,
        timestamp: new Date('2026-12-15T07:00:00.000Z'),
      },
    });
    usedRedemptionId = used.id;

    const rejected = await prisma.redemption.create({
      data: {
        rewardId: snack.id,
        userId: childId,
        status: 'REJECTED',
        pointsCost: 15,
        timestamp: new Date('2026-12-15T09:00:00.000Z'),
      },
    });
    rejectedRedemptionId = rejected.id;

    const spendOnly = await prisma.redemption.create({
      data: {
        rewardId: edited.id,
        userId: childId,
        status: 'PENDING',
        pointsCost: 12,
        timestamp: new Date('2026-12-16T03:00:00.000Z'),
      },
    });
    spendOnlyRedemptionId = spendOnly.id;

    for (let index = 0; index < 12; index += 1) {
      await prisma.redemption.create({
        data: {
          rewardId: snack.id,
          userId: childId,
          status: 'APPROVED',
          pointsCost: 5,
          timestamp: new Date(`2026-12-10T0${index % 9}:00:00.000Z`),
        },
      });
    }
  });

  after(async () => {
    await prisma?.$disconnect();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('shows earned and spent points on the same Bangkok day and keeps spend-only rows', async () => {
    const overview = await loadFamilyOverview(MONTH_KEY);
    const day = overview.days.find((item) => item.dateKey === DATE_KEY);
    const childSummary = day?.members.find((member) => member.userId === childId);
    const parentSummary = day?.members.find((member) => member.userId === parentId);
    const trend = overview.dailyTrend.find((item) => item.dateKey === DATE_KEY);

    assert.equal(childSummary?.pointsEarned, 25);
    assert.equal(childSummary?.pointsSpent, 80);
    assert.equal(parentSummary?.pointsSpent, 20);
    assert.equal(trend?.pointsByUser[childId], 25);
    assert.equal(trend?.spentByUser[childId], 80);
    assert.equal(childSummary?.redemptionsCount, 3);

    const spendOnlyDay = overview.days.find((item) => item.dateKey === OTHER_DATE_KEY);
    const spendOnlySummary = spendOnlyDay?.members.find((member) => member.userId === childId);
    assert.equal(spendOnlySummary?.pointsEarned, 0);
    assert.equal(spendOnlySummary?.pointsSpent, 12);
    assert.equal(spendOnlySummary?.redemptionsCount, 1);
  });

  it('excludes REJECTED redemptions from daily spent totals while keeping the history row', async () => {
    const overview = await loadFamilyOverview(MONTH_KEY);
    const childSummary = overview.days
      .find((item) => item.dateKey === DATE_KEY)
      ?.members.find((member) => member.userId === childId);
    assert.equal(childSummary?.pointsSpent, 80);

    const history = await loadFamilyHistory(baseFilters({ member: childId, date: DATE_KEY }));
    const rejected = history.items.find((item) => item.id === rejectedRedemptionId);
    assert.equal(rejected?.kind, 'reward');
    if (rejected?.kind === 'reward') {
      assert.equal(rejected.refunded, true);
      assert.equal(rejected.pointsCost, 15);
      assert.equal(rejected.displayStatus, 'REJECTED');
    }
  });

  it('uses the stored redemption cost after the catalog price changes', async () => {
    const history = await loadFamilyHistory(
      baseFilters({ member: childId, date: OTHER_DATE_KEY, missionType: 'REWARD' }),
    );
    const spendOnly = history.items.find((item) => item.id === spendOnlyRedemptionId);
    assert.equal(spendOnly?.kind, 'reward');
    if (spendOnly?.kind === 'reward') {
      assert.equal(spendOnly.pointsCost, 12);
    }
  });

  it('filters combined history by Reward, member, date, status, and paginates', async () => {
    const rewardsOnly = await loadFamilyHistory(
      baseFilters({ missionType: 'REWARD', member: childId, sort: 'date-desc', page: 1 }),
    );
    assert.equal(rewardsOnly.items.every((item) => item.kind === 'reward'), true);
    assert.equal(rewardsOnly.pageSize, 10);
    assert.equal(rewardsOnly.items.length, 10);
    assert.equal(rewardsOnly.total > 10, true);
    assert.equal(rewardsOnly.totalPages > 1, true);

    const pageTwo = await loadFamilyHistory(
      baseFilters({ missionType: 'REWARD', member: childId, sort: 'date-desc', page: 2 }),
    );
    assert.equal(pageTwo.page, 2);
    assert.equal(pageTwo.items.length > 0, true);
    assert.equal(
      pageTwo.items.some((item) => rewardsOnly.items.some((first) => first.id === item.id)),
      false,
    );

    const usedOnly = await loadFamilyHistory(baseFilters({ status: 'USED' }));
    assert.equal(usedOnly.items.length, 1);
    assert.equal(usedOnly.items[0]?.id, usedRedemptionId);
    assert.equal(usedOnly.items[0]?.kind, 'reward');
    if (usedOnly.items[0]?.kind === 'reward') {
      assert.equal(usedOnly.items[0].displayStatus, 'USED');
    }

    const pendingRewards = await loadFamilyHistory(
      baseFilters({ missionType: 'REWARD', status: 'PENDING', member: childId }),
    );
    assert.equal(
      pendingRewards.items.every((item) => item.kind === 'reward' && item.status === 'PENDING'),
      true,
    );
    assert.equal(pendingRewards.items.some((item) => item.id === pendingRedemptionId), true);

    const approvedUnused = await loadFamilyHistory(
      baseFilters({ missionType: 'REWARD', status: 'APPROVED', member: childId, date: DATE_KEY }),
    );
    assert.equal(approvedUnused.items.some((item) => item.id === approvedRedemptionId), true);
    assert.equal(approvedUnused.items.some((item) => item.id === usedRedemptionId), false);
  });

  it('sorts combined mission and reward history by date and points', async () => {
    const newest = await loadFamilyHistory(baseFilters({ date: DATE_KEY, sort: 'date-desc' }));
    assert.equal(newest.items[0]?.id, rejectedRedemptionId);
    assert.equal(newest.items.some((item) => item.id === approvedMissionId), true);
    assert.equal(newest.items.some((item) => item.kind === 'reward'), true);

    const oldest = await loadFamilyHistory(baseFilters({ date: DATE_KEY, sort: 'date-asc' }));
    assert.equal(oldest.items[0]?.id, approvedMissionId);

    const highest = await loadFamilyHistory(baseFilters({ date: DATE_KEY, sort: 'points-desc' }));
    assert.equal(highest.items[0]?.kind, 'mission');
    if (highest.items[0]?.kind === 'mission') {
      assert.equal(highest.items[0].awardedPoints, 25);
    }

    const lowest = await loadFamilyHistory(baseFilters({ date: DATE_KEY, sort: 'points-asc' }));
    assert.equal(lowest.items[0]?.kind, 'reward');
    if (lowest.items[0]?.kind === 'reward') {
      assert.equal(lowest.items[0].pointsCost, 50);
      assert.equal(lowest.items[0].refunded, false);
    }
  });
});
