import { getLocalDateKey, isValidDateKey, isValidMonthKey as isCalendarMonthKey } from './dates';

export const HISTORY_PAGE_SIZE = 10;

export const HISTORY_STATUSES = ['ALL', 'APPROVED', 'PENDING', 'REJECTED', 'USED'] as const;
export const HISTORY_MISSION_TYPES = ['ALL', 'DAILY', 'ONE_TIME', 'REWARD', 'CLAW'] as const;
export const HISTORY_SORTS = ['date-desc', 'date-asc', 'points-desc', 'points-asc'] as const;

export type HistoryStatusFilter = (typeof HISTORY_STATUSES)[number];
export type HistoryMissionTypeFilter = (typeof HISTORY_MISSION_TYPES)[number];
export type HistorySort = (typeof HISTORY_SORTS)[number];

export type OverviewSearchParams = {
  month?: string | string[];
  date?: string | string[];
  calendarMember?: string | string[];
  member?: string | string[];
  status?: string | string[];
  type?: string | string[];
  sort?: string | string[];
  page?: string | string[];
};

export type OverviewFilters = {
  month: string;
  date: string | null;
  calendarMember: string | null;
  member: string | null;
  status: HistoryStatusFilter;
  missionType: HistoryMissionTypeFilter;
  sort: HistorySort;
  page: number;
};

export type OverviewMember = {
  id: string;
  name: string;
  role: string;
  pointsBalance: number;
  completedMissions: number;
  avatarConfig: string | null;
};

export type DayMemberSummary = {
  userId: string;
  pointsEarned: number;
  pointsSpent: number;
  redemptionsCount: number;
  oneTimeCompleted: number;
  dailyCompleted: number;
  dailyTotal: number;
  missionsCompleted: number;
};

export type CalendarDay = {
  dateKey: string;
  members: DayMemberSummary[];
};

export type DailyTrendPoint = {
  dateKey: string;
  pointsByUser: Record<string, number>;
  spentByUser: Record<string, number>;
  completedByUser: Record<string, number>;
};

export type FamilyOverviewData = {
  month: string;
  todayKey: string;
  members: OverviewMember[];
  days: CalendarDay[];
  dailyTrend: DailyTrendPoint[];
};

export type FamilyMissionHistoryItem = {
  kind: 'mission';
  id: string;
  status: string;
  submittedAt: Date;
  reviewedAt: Date | null;
  awardedPoints: number | null;
  round: number;
  user: { id: string; name: string };
  mission: { title: string; frequency: string; points: number };
};

export type FamilyRewardHistoryItem = {
  kind: 'reward';
  id: string;
  status: string;
  displayStatus: string;
  timestamp: Date;
  usedAt: Date | null;
  pointsCost: number;
  refunded: boolean;
  user: { id: string; name: string };
  reward: { title: string };
};

export type FamilyClawHistoryItem = {
  kind: 'claw';
  id: string;
  timestamp: Date;
  pointsCost: number;
  caught: boolean;
  dollId: string | null;
  user: { id: string; name: string };
};

export type FamilyHistoryItem =
  | FamilyMissionHistoryItem
  | FamilyRewardHistoryItem
  | FamilyClawHistoryItem;

export type FamilyHistoryResult = {
  items: FamilyHistoryItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

function firstParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function currentMonthKey(date = new Date()): string {
  return getLocalDateKey(date).slice(0, 7);
}

export function parseOverviewFilters(params: OverviewSearchParams): OverviewFilters {
  const monthParam = firstParam(params.month);
  const dateParam = firstParam(params.date);
  const calendarMember = firstParam(params.calendarMember) || null;
  const member = firstParam(params.member) || null;
  const statusParam = firstParam(params.status);
  const typeParam = firstParam(params.type);
  const sortParam = firstParam(params.sort);
  const pageParam = Number(firstParam(params.page) ?? '1');

  const month = monthParam && isCalendarMonthKey(monthParam) ? monthParam : currentMonthKey();
  const date = dateParam && isValidDateKey(dateParam) ? dateParam : null;
  const status = HISTORY_STATUSES.includes(statusParam as HistoryStatusFilter)
    ? (statusParam as HistoryStatusFilter)
    : 'ALL';
  const missionType = HISTORY_MISSION_TYPES.includes(typeParam as HistoryMissionTypeFilter)
    ? (typeParam as HistoryMissionTypeFilter)
    : 'ALL';
  const sort = HISTORY_SORTS.includes(sortParam as HistorySort)
    ? (sortParam as HistorySort)
    : 'date-desc';
  const page = Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1;

  return {
    month,
    date,
    calendarMember,
    member,
    status,
    missionType,
    sort,
    page,
  };
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [year, month] = monthKey.split('-').map(Number);
  const shifted = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function isValidMonthKey(value: string): boolean {
  return isCalendarMonthKey(value);
}

export function redemptionDisplayStatus(status: string, usedAt: Date | null): string {
  if ((status === 'APPROVED' || status === 'PENDING') && usedAt) return 'USED';
  if (status === 'PENDING') return 'APPROVED';
  return status;
}

export function redemptionPointsCost(redemption: {
  pointsCost: number | null;
  reward: { pointsCost: number };
}): number {
  return redemption.pointsCost ?? redemption.reward.pointsCost;
}

export function isSpentRedemptionStatus(status: string): boolean {
  return status !== 'REJECTED';
}
