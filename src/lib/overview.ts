import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { requireSession } from './auth';
import { getFamilyDayRange, getFamilyMonthRange, getLocalDateKey } from './dates';
import {
  HISTORY_PAGE_SIZE,
  isValidMonthKey,
  type CalendarDay,
  type DayMemberSummary,
  type FamilyHistoryResult,
  type FamilyOverviewData,
  type HistorySort,
  type OverviewFilters,
} from './overview-shared';

export {
  HISTORY_PAGE_SIZE,
  parseOverviewFilters,
  shiftMonthKey,
} from './overview-shared';
export type {
  FamilyHistoryResult,
  FamilyOverviewData,
  OverviewFilters,
  OverviewSearchParams,
} from './overview-shared';

type DailyMissionRow = {
  id: string;
  assignedUserId: string | null;
  createdById: string | null;
  createdAt: Date;
  isActive: boolean;
  isArchived: boolean;
};

function currentMonthKey(date = new Date()): string {
  return getLocalDateKey(date).slice(0, 7);
}

function monthRange(monthKey: string): { start: Date; end: Date } {
  return getFamilyMonthRange(monthKey);
}

function localDayRange(dateKey: string): { start: Date; end: Date } {
  return getFamilyDayRange(dateKey);
}

function listMonthDateKeys(monthKey: string): string[] {
  const [year, month] = monthKey.split('-').map(Number);
  const dayCount = new Date(year, month, 0).getDate();
  return Array.from({ length: dayCount }, (_, index) => {
    return `${monthKey}-${String(index + 1).padStart(2, '0')}`;
  });
}

function approvedPoints(awardedPoints: number | null, missionPoints: number): number {
  return awardedPoints ?? missionPoints;
}

function completionDateKey(reviewedAt: Date | null, submittedAt: Date): string {
  return getLocalDateKey(reviewedAt ?? submittedAt);
}

function isApprovedStatus(status: string): boolean {
  return status === 'APPROVED';
}

function isDailyMissionApplicable(
  mission: DailyMissionRow,
  userId: string,
  dateKey: string,
): boolean {
  if (mission.createdById === userId) return false;
  if (mission.assignedUserId && mission.assignedUserId !== userId) return false;
  if (getLocalDateKey(mission.createdAt) > dateKey) return false;
  return mission.isActive && !mission.isArchived;
}

function emptyDaySummary(userId: string): DayMemberSummary {
  return {
    userId,
    pointsEarned: 0,
    oneTimeCompleted: 0,
    dailyCompleted: 0,
    dailyTotal: 0,
    missionsCompleted: 0,
  };
}

export async function getFamilyOverview(monthKey: string): Promise<FamilyOverviewData> {
  await requireSession();

  const month = isValidMonthKey(monthKey) ? monthKey : currentMonthKey();
  const { start, end } = monthRange(month);
  const dateKeys = listMonthDateKeys(month);

  const [members, dailyMissions, approvedDaily, approvedOneTime, completedCounts] = await Promise.all([
    prisma.user.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        role: true,
        pointsBalance: true,
      },
    }),
    prisma.mission.findMany({
      where: { frequency: 'DAILY' },
      select: {
        id: true,
        assignedUserId: true,
        createdById: true,
        createdAt: true,
        isActive: true,
        isArchived: true,
      },
    }),
    prisma.missionSubmission.findMany({
      where: {
        status: 'APPROVED',
        dateKey: { startsWith: month },
        mission: { frequency: 'DAILY' },
      },
      select: {
        userId: true,
        missionId: true,
        dateKey: true,
        awardedPoints: true,
        status: true,
        mission: { select: { points: true } },
      },
    }),
    prisma.missionSubmission.findMany({
      where: {
        status: 'APPROVED',
        mission: { frequency: 'ONE_TIME' },
        OR: [
          { reviewedAt: { gte: start, lt: end } },
          { reviewedAt: null, submittedAt: { gte: start, lt: end } },
        ],
      },
      select: {
        userId: true,
        status: true,
        reviewedAt: true,
        submittedAt: true,
        awardedPoints: true,
        mission: { select: { points: true } },
      },
    }),
    prisma.missionSubmission.groupBy({
      by: ['userId'],
      where: { status: 'APPROVED' },
      _count: { _all: true },
    }),
  ]);

  const completedByUser = new Map(
    completedCounts.map((row) => [row.userId, row._count._all]),
  );

  const dayMap = new Map<string, Map<string, DayMemberSummary>>();
  for (const dateKey of dateKeys) {
    const memberMap = new Map<string, DayMemberSummary>();
    for (const member of members) {
      memberMap.set(member.id, emptyDaySummary(member.id));
    }
    dayMap.set(dateKey, memberMap);
  }

  const dailyCompletedIds = new Map<string, Set<string>>();

  for (const submission of approvedDaily) {
    if (!isApprovedStatus(submission.status)) continue;

    const memberMap = dayMap.get(submission.dateKey);
    const summary = memberMap?.get(submission.userId);
    if (!summary) continue;

    const points = approvedPoints(submission.awardedPoints, submission.mission.points);
    summary.pointsEarned += points;
    summary.missionsCompleted += 1;

    const completedKey = `${submission.dateKey}:${submission.userId}`;
    const completedSet = dailyCompletedIds.get(completedKey) ?? new Set<string>();
    completedSet.add(submission.missionId);
    dailyCompletedIds.set(completedKey, completedSet);
  }

  for (const submission of approvedOneTime) {
    if (!isApprovedStatus(submission.status)) continue;

    const dateKey = completionDateKey(submission.reviewedAt, submission.submittedAt);
    const summary = dayMap.get(dateKey)?.get(submission.userId);
    if (!summary) continue;

    summary.oneTimeCompleted += 1;
    summary.missionsCompleted += 1;
    summary.pointsEarned += approvedPoints(submission.awardedPoints, submission.mission.points);
  }

  for (const dateKey of dateKeys) {
    const memberMap = dayMap.get(dateKey);
    if (!memberMap) continue;

    for (const member of members) {
      const summary = memberMap.get(member.id);
      if (!summary) continue;

      const completedSet = dailyCompletedIds.get(`${dateKey}:${member.id}`) ?? new Set<string>();
      const applicableIds = new Set(
        dailyMissions
          .filter((mission) => isDailyMissionApplicable(mission, member.id, dateKey))
          .map((mission) => mission.id),
      );

      for (const missionId of completedSet) {
        applicableIds.add(missionId);
      }

      summary.dailyCompleted = completedSet.size;
      summary.dailyTotal = applicableIds.size;
    }
  }

  const days: CalendarDay[] = dateKeys.map((dateKey) => ({
    dateKey,
    members: members.map((member) => dayMap.get(dateKey)?.get(member.id) ?? emptyDaySummary(member.id)),
  }));

  return {
    month,
    todayKey: getLocalDateKey(),
    members: members.map((member) => ({
      ...member,
      completedMissions: completedByUser.get(member.id) ?? 0,
    })),
    days,
    dailyTrend: days.map((day) => ({
      dateKey: day.dateKey,
      pointsByUser: Object.fromEntries(day.members.map((member) => [member.userId, member.pointsEarned])),
      completedByUser: Object.fromEntries(
        day.members.map((member) => [member.userId, member.missionsCompleted]),
      ),
    })),
  };
}

function oneTimeDateClause(dateKey: string): Prisma.MissionSubmissionWhereInput {
  const { start, end } = localDayRange(dateKey);
  return {
    mission: { frequency: 'ONE_TIME' },
    OR: [
      { status: 'PENDING', submittedAt: { gte: start, lt: end } },
      { status: { not: 'PENDING' }, reviewedAt: { gte: start, lt: end } },
      { status: { not: 'PENDING' }, reviewedAt: null, submittedAt: { gte: start, lt: end } },
    ],
  };
}

function historyWhere(filters: OverviewFilters): Prisma.MissionSubmissionWhereInput {
  const where: Prisma.MissionSubmissionWhereInput = {};

  if (filters.member) {
    where.userId = filters.member;
  }
  if (filters.status !== 'ALL') {
    where.status = filters.status;
  }

  if (filters.date) {
    if (filters.missionType === 'DAILY') {
      where.dateKey = filters.date;
      where.mission = { frequency: 'DAILY' };
    } else if (filters.missionType === 'ONE_TIME') {
      Object.assign(where, oneTimeDateClause(filters.date));
    } else {
      where.OR = [
        { dateKey: filters.date, mission: { frequency: 'DAILY' } },
        oneTimeDateClause(filters.date),
      ];
    }
  } else if (filters.missionType !== 'ALL') {
    where.mission = { frequency: filters.missionType };
  }

  return where;
}

function historyOrderBy(sort: HistorySort): Prisma.MissionSubmissionOrderByWithRelationInput[] {
  if (sort === 'date-asc') {
    return [{ submittedAt: 'asc' }, { id: 'asc' }];
  }
  if (sort === 'points-desc') {
    return [{ mission: { points: 'desc' } }, { submittedAt: 'desc' }];
  }
  if (sort === 'points-asc') {
    return [{ mission: { points: 'asc' } }, { submittedAt: 'desc' }];
  }
  return [{ submittedAt: 'desc' }, { id: 'desc' }];
}

export async function getFamilyHistory(filters: OverviewFilters): Promise<FamilyHistoryResult> {
  await requireSession();

  const where = historyWhere(filters);
  const total = await prisma.missionSubmission.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / HISTORY_PAGE_SIZE));
  const page = Math.min(filters.page, totalPages);

  const items = await prisma.missionSubmission.findMany({
    where,
    include: {
      user: { select: { id: true, name: true } },
      mission: { select: { title: true, frequency: true, points: true } },
    },
    orderBy: historyOrderBy(filters.sort),
    skip: (page - 1) * HISTORY_PAGE_SIZE,
    take: HISTORY_PAGE_SIZE,
  });

  return {
    items: items.map((item) => ({
      id: item.id,
      status: item.status,
      submittedAt: item.submittedAt,
      reviewedAt: item.reviewedAt,
      awardedPoints:
        isApprovedStatus(item.status)
          ? approvedPoints(item.awardedPoints, item.mission.points)
          : null,
      round: item.round,
      user: item.user,
      mission: item.mission,
    })),
    total,
    page,
    pageSize: HISTORY_PAGE_SIZE,
    totalPages,
  };
}
