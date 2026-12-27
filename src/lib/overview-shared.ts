import { getLocalDateKey } from './dates';

export const HISTORY_PAGE_SIZE = 10;

export const HISTORY_STATUSES = ['ALL', 'APPROVED', 'PENDING', 'REJECTED'] as const;
export const HISTORY_MISSION_TYPES = ['ALL', 'DAILY', 'ONE_TIME'] as const;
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
};

export type DayMemberSummary = {
  userId: string;
  pointsEarned: number;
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
  completedByUser: Record<string, number>;
};

export type FamilyOverviewData = {
  month: string;
  todayKey: string;
  members: OverviewMember[];
  days: CalendarDay[];
  dailyTrend: DailyTrendPoint[];
};

export type FamilyHistoryItem = {
  id: string;
  status: string;
  submittedAt: Date;
  reviewedAt: Date | null;
  awardedPoints: number | null;
  round: number;
  user: { id: string; name: string };
  mission: { title: string; frequency: string; points: number };
};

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

function isMonthKey(value: string): boolean {
  return /^\d{4}-\d{2}$/.test(value);
}

function isDateKey(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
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

  const month = monthParam && isMonthKey(monthParam) ? monthParam : currentMonthKey();
  const date = dateParam && isDateKey(dateParam) ? dateParam : null;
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
  return isMonthKey(value);
}
