import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { getFamilyDayRange, getFamilyMonthRange, getLocalDateKey } from './dates';
import { resolveAwardedPointsForSubmissions } from './awarded-points-resolve';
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

type DailyMissionRow = {
  id: string;
  assignedUserId: string | null;
  createdById: string | null;
  createdAt: Date;
  isActive: boolean;
  isArchived: boolean;
};

type HistorySubmissionRow = {
  id: string;
  userId: string;
  status: string;
  submittedAt: Date;
  reviewedAt: Date | null;
  reviewedById: string | null;
  awardedPoints: number | null;
  round: number;
  user: { id: string; name: string };
  mission: { title: string; frequency: string; points: number };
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
  const dayCount = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: dayCount }, (_, index) => {
    return `${monthKey}-${String(index + 1).padStart(2, '0')}`;
  });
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

function isPointsSort(sort: HistorySort): boolean {
  return sort === 'points-desc' || sort === 'points-asc';
}

function historySortPoints(item: {
  status: string;
  awardedPoints: number | null;
  mission: { points: number };
}): number {
  if (isApprovedStatus(item.status)) {
    return item.awardedPoints ?? item.mission.points;
  }
  return item.mission.points;
}

function compareHistoryByPoints(
  left: HistorySubmissionRow,
  right: HistorySubmissionRow,
  sort: HistorySort,
): number {
  const leftPoints = historySortPoints(left);
  const rightPoints = historySortPoints(right);
  const pointsDelta = sort === 'points-asc' ? leftPoints - rightPoints : rightPoints - leftPoints;
  if (pointsDelta !== 0) return pointsDelta;

  const submittedDelta = right.submittedAt.getTime() - left.submittedAt.getTime();
  if (submittedDelta !== 0) return submittedDelta;
  return right.id.localeCompare(left.id);
}

export async function loadFamilyOverview(monthKey: string): Promise<FamilyOverviewData> {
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
        id: true,
        userId: true,
        missionId: true,
        dateKey: true,
        awardedPoints: true,
        status: true,
        reviewedAt: true,
        reviewedById: true,
        submittedAt: true,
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
        id: true,
        userId: true,
        status: true,
        reviewedAt: true,
        reviewedById: true,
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

  const [resolvedDaily, resolvedOneTime] = await Promise.all([
    resolveAwardedPointsForSubmissions(approvedDaily),
    resolveAwardedPointsForSubmissions(approvedOneTime),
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

  for (const submission of resolvedDaily) {
    if (!isApprovedStatus(submission.status)) continue;

    const memberMap = dayMap.get(submission.dateKey);
    const summary = memberMap?.get(submission.userId);
    if (!summary) continue;

    const points = submission.awardedPoints ?? 0;
    summary.pointsEarned += points;
    summary.missionsCompleted += 1;

    const completedKey = `${submission.dateKey}:${submission.userId}`;
    const completedSet = dailyCompletedIds.get(completedKey) ?? new Set<string>();
    completedSet.add(submission.missionId);
    dailyCompletedIds.set(completedKey, completedSet);
  }

  for (const submission of resolvedOneTime) {
    if (!isApprovedStatus(submission.status)) continue;

    const dateKey = completionDateKey(submission.reviewedAt, submission.submittedAt);
    const summary = dayMap.get(dateKey)?.get(submission.userId);
    if (!summary) continue;

    summary.oneTimeCompleted += 1;
    summary.missionsCompleted += 1;
    summary.pointsEarned += submission.awardedPoints ?? 0;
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
  return [{ submittedAt: 'desc' }, { id: 'desc' }];
}

function mapHistoryItem(item: HistorySubmissionRow) {
  return {
    id: item.id,
    status: item.status,
    submittedAt: item.submittedAt,
    reviewedAt: item.reviewedAt,
    awardedPoints: isApprovedStatus(item.status) ? item.awardedPoints : null,
    round: item.round,
    user: item.user,
    mission: item.mission,
  };
}

export async function loadFamilyHistory(filters: OverviewFilters): Promise<FamilyHistoryResult> {
  const where = historyWhere(filters);
  const total = await prisma.missionSubmission.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / HISTORY_PAGE_SIZE));
  const page = Math.min(filters.page, totalPages);
  const sortByPoints = isPointsSort(filters.sort);

  const items = await prisma.missionSubmission.findMany({
    where,
    include: {
      user: { select: { id: true, name: true } },
      mission: { select: { title: true, frequency: true, points: true } },
    },
    orderBy: historyOrderBy(filters.sort),
    ...(sortByPoints
      ? {}
      : {
          skip: (page - 1) * HISTORY_PAGE_SIZE,
          take: HISTORY_PAGE_SIZE,
        }),
  });

  const resolvedItems = await resolveAwardedPointsForSubmissions(items);
  const orderedItems = sortByPoints
    ? [...resolvedItems].sort((left, right) => compareHistoryByPoints(left, right, filters.sort))
    : resolvedItems;
  const pageItems = sortByPoints
    ? orderedItems.slice((page - 1) * HISTORY_PAGE_SIZE, page * HISTORY_PAGE_SIZE)
    : orderedItems;

  return {
    items: pageItems.map(mapHistoryItem),
    total,
    page,
    pageSize: HISTORY_PAGE_SIZE,
    totalPages,
  };
}
