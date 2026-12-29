'use client';

import { useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import StatusBadge from '@/components/StatusBadge';
import UserAvatar from '@/components/UserAvatar';
import { useI18n } from '@/components/I18nProvider';
import TimePoolLiveTime from '@/components/TimePoolLiveTime';
import type { TimePoolView } from '@/lib/time-pool';
import { getFamilyWeekday } from '@/lib/dates';
import {
  HISTORY_PAGE_SIZE,
  shiftMonthKey,
  type DayMemberSummary,
  type FamilyHistoryItem,
  type FamilyHistoryResult,
  type FamilyOverviewData,
  type HistorySort,
  type OverviewFilters,
  type OverviewMember,
} from '@/lib/overview-shared';

type ChartMetric = 'points' | 'completed' | 'spent';

function niceChartMax(value: number) {
  if (value <= 4) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  return Math.ceil(value / magnitude) * magnitude;
}

function memberHasPastActivity(summary: DayMemberSummary) {
  return (
    summary.pointsEarned > 0 ||
    summary.pointsSpent > 0 ||
    summary.redemptionsCount > 0 ||
    summary.oneTimeCompleted > 0 ||
    summary.dailyCompleted > 0
  );
}

function memberHasTodayActivity(summary: DayMemberSummary) {
  return memberHasPastActivity(summary) || summary.dailyTotal > 0;
}

function historyStatusDate(item: FamilyHistoryItem) {
  if (item.kind === 'reward' || item.kind === 'claw') return item.timestamp;
  if (item.status === 'PENDING') return item.submittedAt;
  return item.reviewedAt ?? item.submittedAt;
}

function mondayFirstOffset(monthKey: string) {
  const weekday = getFamilyWeekday(`${monthKey}-01`);
  return weekday === 0 ? 6 : weekday - 1;
}

function memberColor(index: number) {
  return `var(--member-${(index % 5) + 1})`;
}

function buildQuery(filters: OverviewFilters, patch: Partial<OverviewFilters>, resetPage: boolean) {
  const next = { ...filters, ...patch };
  if (resetPage) next.page = 1;

  const params = new URLSearchParams();
  params.set('month', next.month);
  if (next.date) params.set('date', next.date);
  if (next.calendarMember) params.set('calendarMember', next.calendarMember);
  if (next.member) params.set('member', next.member);
  if (next.status !== 'ALL') params.set('status', next.status);
  if (next.missionType !== 'ALL') params.set('type', next.missionType);
  if (next.sort !== 'date-desc') params.set('sort', next.sort);
  if (next.page > 1) params.set('page', String(next.page));
  return params.toString();
}

function chartMetricValue(
  day: FamilyOverviewData['dailyTrend'][number],
  memberId: string,
  metric: ChartMetric,
) {
  if (metric === 'spent') return day.spentByUser[memberId] ?? 0;
  if (metric === 'completed') return day.completedByUser[memberId] ?? 0;
  return day.pointsByUser[memberId] ?? 0;
}

function BarChart({
  members,
  values,
  suffix,
}: {
  members: OverviewMember[];
  values: number[];
  suffix: string;
}) {
  const max = Math.max(1, ...values);

  return (
    <div className="overview-bars">
      {members.map((member, index) => {
        const value = values[index] ?? 0;
        return (
          <div key={member.id} className="overview-bar-row">
            <span className="overview-bar-label">{member.name}</span>
            <div className="overview-bar-track" aria-hidden="true">
              <div
                className="overview-bar-fill"
                style={{
                  width: `${(value / max) * 100}%`,
                  background: memberColor(index),
                }}
              />
            </div>
            <span className="overview-bar-value">
              {value} {suffix}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function DailyTrendChart({
  overview,
  enabledMemberIds,
  metric,
}: {
  overview: FamilyOverviewData;
  enabledMemberIds: Set<string>;
  metric: ChartMetric;
}) {
  const { dict, formatDayLabel } = useI18n();
  const [activeDateKey, setActiveDateKey] = useState<string | null>(null);
  const enabledMembers = overview.members.filter((member) => enabledMemberIds.has(member.id));
  const series = enabledMembers.map((member) => {
    const memberIndex = overview.members.findIndex((item) => item.id === member.id);
    return {
      member,
      color: memberColor(memberIndex),
      values: overview.dailyTrend.map((day) => chartMetricValue(day, member.id, metric)),
    };
  });

  const maxValue = Math.max(0, ...series.flatMap((item) => item.values));
  const max = niceChartMax(maxValue);
  const width = 720;
  const height = 260;
  const padding = { top: 18, right: 16, bottom: 32, left: 42 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;
  const dayCount = overview.dailyTrend.length;
  const step = dayCount > 1 ? innerWidth / (dayCount - 1) : innerWidth;
  const yTicks = [...new Set([0, 0.25, 0.5, 0.75, 1].map((ratio) => Math.round(max * ratio)))];

  const xForIndex = (index: number) => padding.left + index * step;
  const yForValue = (value: number) => padding.top + innerHeight - (value / max) * innerHeight;

  const activeIndex = activeDateKey
    ? overview.dailyTrend.findIndex((day) => day.dateKey === activeDateKey)
    : -1;
  const activeDay = activeIndex >= 0 ? overview.dailyTrend[activeIndex] : null;

  const pickDateFromClientX = (clientX: number, rect: DOMRect) => {
    const relativeX = ((clientX - rect.left) / rect.width) * width;
    const rawIndex = dayCount > 1 ? Math.round((relativeX - padding.left) / step) : 0;
    const index = Math.min(dayCount - 1, Math.max(0, rawIndex));
    return overview.dailyTrend[index]?.dateKey ?? null;
  };

  const chartAria =
    metric === 'spent'
      ? dict.overview.chartSpentAria
      : metric === 'completed'
        ? dict.overview.chartCompletedAria
        : dict.overview.chartPointsAria;

  return (
    <div className="overview-chart-interactive">
      <svg
        className="overview-trend"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        tabIndex={0}
        aria-label={chartAria}
        onMouseLeave={() => setActiveDateKey(null)}
        onMouseMove={(event) => {
          setActiveDateKey(pickDateFromClientX(event.clientX, event.currentTarget.getBoundingClientRect()));
        }}
        onClick={(event) => {
          setActiveDateKey(pickDateFromClientX(event.clientX, event.currentTarget.getBoundingClientRect()));
        }}
        onFocus={() => {
          const todayInMonth = overview.dailyTrend.find((day) => day.dateKey === overview.todayKey);
          setActiveDateKey(todayInMonth?.dateKey ?? overview.dailyTrend.at(-1)?.dateKey ?? null);
        }}
        onBlur={() => setActiveDateKey(null)}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          const currentIndex = activeDateKey
            ? overview.dailyTrend.findIndex((day) => day.dateKey === activeDateKey)
            : overview.dailyTrend.findIndex((day) => day.dateKey === overview.todayKey);
          const startIndex = currentIndex >= 0 ? currentIndex : overview.dailyTrend.length - 1;
          const nextIndex = event.key === 'ArrowRight'
            ? Math.min(overview.dailyTrend.length - 1, startIndex + 1)
            : Math.max(0, startIndex - 1);
          setActiveDateKey(overview.dailyTrend[nextIndex]?.dateKey ?? null);
        }}
      >
        {yTicks.map((tick) => {
          const y = yForValue(tick);
          return (
            <g key={`tick-${tick}`}>
              <line
                x1={padding.left}
                y1={y}
                x2={padding.left + innerWidth}
                y2={y}
                stroke="var(--border)"
                strokeDasharray={tick === 0 ? undefined : '4 6'}
              />
              <text
                x={padding.left - 8}
                y={y + 3}
                textAnchor="end"
                fill="var(--text-secondary)"
                fontSize="11"
              >
                {tick}
              </text>
            </g>
          );
        })}
        {series.map((item) => {
          const coordinates = item.values.map((value, index) => `${xForIndex(index)},${yForValue(value)}`);
          return (
            <g key={item.member.id}>
              <polyline
                points={coordinates.join(' ')}
                fill="none"
                stroke={item.color}
                strokeWidth="3"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {item.values.map((value, index) => (
                <circle
                  key={`${item.member.id}-${overview.dailyTrend[index]?.dateKey}`}
                  cx={xForIndex(index)}
                  cy={yForValue(value)}
                  r={activeIndex === index ? 5 : 3.2}
                  fill={item.color}
                />
              ))}
            </g>
          );
        })}
        {overview.dailyTrend.map((day, index) => (
          Number(day.dateKey.slice(-2)) % 5 === 1 || day.dateKey.endsWith('-01') ? (
            <text
              key={`label-${day.dateKey}`}
              x={xForIndex(index)}
              y={height - 8}
              textAnchor="middle"
              fill="var(--text-secondary)"
              fontSize="10"
            >
              {Number(day.dateKey.slice(-2))}
            </text>
          ) : null
        ))}
        {activeIndex >= 0 && (
          <line
            x1={xForIndex(activeIndex)}
            y1={padding.top}
            x2={xForIndex(activeIndex)}
            y2={padding.top + innerHeight}
            stroke="var(--text-secondary)"
            strokeDasharray="3 4"
          />
        )}
      </svg>
      {activeDay && (
        <div className="overview-chart-tooltip" role="status">
          <strong>{formatDayLabel(activeDay.dateKey)}</strong>
          {enabledMembers.map((member) => {
            const memberIndex = overview.members.findIndex((item) => item.id === member.id);
            const completed = activeDay.completedByUser[member.id] ?? 0;
            return (
              <div key={member.id} className="overview-chart-tooltip-row">
                <span className="overview-member-dot" style={{ background: memberColor(memberIndex) }} />
                <span>{member.name}</span>
                <span className="status-points-approved">+{activeDay.pointsByUser[member.id] ?? 0} {dict.common.pts}</span>
                <span className="status-points-spent">-{activeDay.spentByUser[member.id] ?? 0} {dict.common.pts}</span>
                <span>
                  {completed}{' '}
                  {completed === 1 ? dict.overview.missionSingular : dict.overview.missionPlural}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DayMemberActivity({
  summary,
  memberName,
  showName,
  compact,
}: {
  summary: DayMemberSummary;
  memberName: string | undefined;
  showName: boolean;
  compact: boolean;
}) {
  const { dict, t } = useI18n();

  return (
    <div className={compact ? 'overview-calendar-member' : 'overview-calendar-list-member'}>
      {showName && <strong>{memberName}</strong>}
      {summary.pointsEarned > 0 && (
        <span className="status-points-approved">+{summary.pointsEarned} {dict.common.pts}</span>
      )}
      {summary.pointsSpent > 0 && (
        <span className="status-points-spent">-{summary.pointsSpent} {dict.common.pts}</span>
      )}
      {summary.oneTimeCompleted > 0 && (
        <span>{t(dict.overview.oneTimeCount, { count: summary.oneTimeCompleted })}</span>
      )}
      {(summary.dailyTotal > 0 || summary.dailyCompleted > 0) && (
        <span>
          {t(dict.overview.dailyProgress, {
            completed: summary.dailyCompleted,
            total: summary.dailyTotal,
          })}
        </span>
      )}
    </div>
  );
}

export default function OverviewClient({
  overview,
  history,
  filters,
  timePools,
}: {
  overview: FamilyOverviewData;
  history: FamilyHistoryResult;
  filters: OverviewFilters;
  timePools: Record<string, TimePoolView>;
}) {
  const { dict, t, formatDateTime, formatMonthLabel } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const [chartMetric, setChartMetric] = useState<ChartMetric>('points');
  const [hiddenMemberIds, setHiddenMemberIds] = useState<string[]>([]);

  const weekdays = [
    dict.overview.weekdayMon,
    dict.overview.weekdayTue,
    dict.overview.weekdayWed,
    dict.overview.weekdayThu,
    dict.overview.weekdayFri,
    dict.overview.weekdaySat,
    dict.overview.weekdaySun,
  ];

  const historyStatusLabel = (status: string, kind: 'mission' | 'reward' = 'mission') => {
    if (status === 'APPROVED') return kind === 'reward' ? dict.overview.readyToUse : dict.overview.approved;
    if (status === 'REJECTED') return dict.overview.rejected;
    if (status === 'PENDING') return dict.overview.pending;
    if (status === 'USED') return dict.overview.used;
    return status;
  };

  const enabledMemberIds = useMemo(
    () => overview.members.map((member) => member.id).filter((id) => !hiddenMemberIds.includes(id)),
    [hiddenMemberIds, overview.members],
  );
  const enabledMemberIdSet = useMemo(() => new Set(enabledMemberIds), [enabledMemberIds]);
  const hiddenMemberCount = overview.members.length - enabledMemberIds.length;

  const toggleMember = (memberId: string) => {
    setHiddenMemberIds((current) => {
      const visibleIds = overview.members
        .map((member) => member.id)
        .filter((id) => !current.includes(id));
      if (visibleIds.includes(memberId)) {
        if (visibleIds.length === 1) return current;
        return [...current, memberId];
      }
      return current.filter((id) => id !== memberId);
    });
  };

  const visibleMembers = useMemo(() => {
    if (!filters.calendarMember) return overview.members;
    return overview.members.filter((member) => member.id === filters.calendarMember);
  }, [filters.calendarMember, overview.members]);

  const navigate = (patch: Partial<OverviewFilters>, resetPage = true) => {
    const query = buildQuery(filters, patch, resetPage);
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const handleDayClick = (dateKey: string) => {
    navigate({ date: filters.date === dateKey ? null : dateKey });
  };

  const leadingEmptyDays = mondayFirstOffset(overview.month);
  const chartHeading =
    chartMetric === 'spent'
      ? dict.overview.dailyPointsSpent
      : chartMetric === 'completed'
        ? dict.overview.dailyCompletedMissions
        : dict.overview.dailyPointsEarned;

  return (
    <div className="overview-page">
      <h1 style={{ marginBottom: '0.5rem' }}>{dict.overview.title}</h1>
      <p className="text-muted" style={{ marginBottom: '1.5rem' }}>
        {dict.overview.subtitle}
      </p>

      <section className="overview-summary-grid">
        {overview.members.map((member, index) => {
          const enabled = enabledMemberIdSet.has(member.id);
          return (
            <button
              key={member.id}
              type="button"
              className={`glass-panel overview-summary-card overview-member-toggle${enabled ? ' is-active' : ' is-muted'}`}
              style={{ ['--member-color' as string]: memberColor(index) }}
              aria-pressed={enabled}
              onClick={() => toggleMember(member.id)}
            >
              <div className="overview-member-toggle-heading">
                <UserAvatar
                  config={member.avatarConfig}
                  seed={member.id}
                  size={28}
                  title={member.name}
                  className="overview-member-avatar"
                />
                <span className="overview-member-dot" style={{ background: memberColor(index) }} />
                <span className="text-muted">{member.role === 'PARENT' ? dict.common.parent : dict.common.child}</span>
              </div>
              <h2 style={{ margin: '0.25rem 0 0.75rem' }}>{member.name}</h2>
              <div className="overview-summary-stat">
                <span>{dict.overview.currentPoints}</span>
                <strong>{member.pointsBalance} {dict.common.pts}</strong>
              </div>
              <div className="overview-summary-stat">
                <span>{dict.overview.completedMissions}</span>
                <strong>{t(dict.overview.missionsCount, { count: member.completedMissions })}</strong>
              </div>
              {timePools[member.id] && (
                <div className="overview-play-time">
                  <span>{timePools[member.id].label?.trim() || dict.overview.playTime}</span>
                  <strong className="overview-play-time-value">
                    {timePools[member.id].status === 'running' && <span className="time-pool-status-dot" aria-hidden="true" style={{ background: 'var(--success)' }} />}
                    <TimePoolLiveTime pool={timePools[member.id]} />
                  </strong>
                </div>
              )}
            </button>
          );
        })}
      </section>
      <p className="text-muted overview-toggle-hint">
        {dict.overview.toggleHint}
        {hiddenMemberCount > 0 && (
          <>
            {' '}
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setHiddenMemberIds([])}
            >
              {dict.overview.showAll}
            </button>
          </>
        )}
      </p>

      <section className="overview-charts">
        <article className="glass-panel overview-chart-card">
          <h2>{dict.overview.currentPoints}</h2>
          <BarChart
            members={overview.members}
            values={overview.members.map((member) => member.pointsBalance)}
            suffix={dict.common.pts}
          />
        </article>
        <article className="glass-panel overview-chart-card">
          <h2>{dict.overview.completedMissions}</h2>
          <BarChart
            members={overview.members}
            values={overview.members.map((member) => member.completedMissions)}
            suffix=""
          />
        </article>
        <article className="glass-panel overview-chart-card overview-chart-wide">
          <div className="overview-section-heading">
            <h2>{chartHeading}</h2>
            <div className="overview-metric-toggle" role="group" aria-label={dict.overview.graphMetric}>
              <button
                type="button"
                className={`btn ${chartMetric === 'points' ? 'btn-primary' : 'btn-outline'}`}
                aria-pressed={chartMetric === 'points'}
                onClick={() => setChartMetric('points')}
              >
                {dict.overview.pointsEarned}
              </button>
              <button
                type="button"
                className={`btn ${chartMetric === 'completed' ? 'btn-primary' : 'btn-outline'}`}
                aria-pressed={chartMetric === 'completed'}
                onClick={() => setChartMetric('completed')}
              >
                {dict.overview.completedMissions}
              </button>
              <button
                type="button"
                className={`btn ${chartMetric === 'spent' ? 'btn-primary' : 'btn-outline'}`}
                aria-pressed={chartMetric === 'spent'}
                onClick={() => setChartMetric('spent')}
              >
                {dict.overview.pointsSpent}
              </button>
            </div>
            <span className="text-muted">{formatMonthLabel(overview.month)}</span>
          </div>
          <div className="overview-chart-legend">
            {overview.members.map((member, index) => {
              const enabled = enabledMemberIdSet.has(member.id);
              return (
                <button
                  key={`legend-${member.id}`}
                  type="button"
                  className={`overview-legend-chip${enabled ? ' is-active' : ' is-muted'}`}
                  style={{ ['--member-color' as string]: memberColor(index) }}
                  aria-pressed={enabled}
                  onClick={() => toggleMember(member.id)}
                >
                  <span className="overview-member-dot" style={{ background: memberColor(index) }} />
                  {member.name}
                </button>
              );
            })}
          </div>
          <DailyTrendChart
            overview={overview}
            enabledMemberIds={enabledMemberIdSet}
            metric={chartMetric}
          />
        </article>
      </section>

      <section className="glass-panel overview-calendar-panel">
        <div className="overview-section-heading">
          <h2>{dict.overview.dailySummary}</h2>
          <div className="overview-calendar-controls">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate({ month: shiftMonthKey(overview.month, -1), date: null })}
            >
              {dict.overview.previous}
            </button>
            <strong>{formatMonthLabel(overview.month)}</strong>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate({ month: shiftMonthKey(overview.month, 1), date: null })}
            >
              {dict.overview.next}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate({ month: overview.todayKey.slice(0, 7), date: overview.todayKey })}
            >
              {dict.overview.today}
            </button>
          </div>
        </div>

        <div className="overview-filter-row">
          <label>
            {dict.overview.calendarMember}
            <select
              className="input-field"
              value={filters.calendarMember ?? ''}
              onChange={(event) => navigate({ calendarMember: event.target.value || null }, false)}
            >
              <option value="">{dict.overview.allMembers}</option>
              {overview.members.map((member) => (
                <option key={member.id} value={member.id}>{member.name}</option>
              ))}
            </select>
          </label>
          {filters.date && (
            <button type="button" className="btn btn-outline" onClick={() => navigate({ date: null })}>
              {dict.overview.clearDate}
            </button>
          )}
        </div>

        <div className="overview-calendar-weekdays">
          {weekdays.map((day) => (
            <div key={day}>{day}</div>
          ))}
        </div>
        <div className="overview-calendar-grid">
          {Array.from({ length: leadingEmptyDays }).map((_, index) => (
            <div key={`empty-${index}`} className="overview-calendar-cell is-empty" />
          ))}
          {overview.days.map((day) => {
            const isSelected = filters.date === day.dateKey;
            const isToday = overview.todayKey === day.dateKey;
            const summaries = day.members.filter((summary) =>
              visibleMembers.some((member) => member.id === summary.userId),
            );

            return (
              <button
                key={day.dateKey}
                type="button"
                className={`overview-calendar-cell${isSelected ? ' is-selected' : ''}${isToday ? ' is-today' : ''}`}
                onClick={() => handleDayClick(day.dateKey)}
                aria-pressed={isSelected}
              >
                <div className="overview-calendar-day">{Number(day.dateKey.slice(-2))}</div>
                {day.dateKey <= overview.todayKey &&
                  summaries
                    .filter((summary) =>
                      isToday ? memberHasTodayActivity(summary) : memberHasPastActivity(summary),
                    )
                    .map((summary) => {
                      const member = overview.members.find((item) => item.id === summary.userId);
                      return (
                        <DayMemberActivity
                          key={summary.userId}
                          summary={summary}
                          memberName={member?.name}
                          showName={visibleMembers.length > 1}
                          compact
                        />
                      );
                    })}
              </button>
            );
          })}
        </div>
        <div className="overview-calendar-list">
          {overview.days.map((day) => {
            const isSelected = filters.date === day.dateKey;
            const isToday = overview.todayKey === day.dateKey;
            const summaries = day.members.filter((summary) =>
              visibleMembers.some((member) => member.id === summary.userId),
            );

            return (
              <button
                key={`list-${day.dateKey}`}
                type="button"
                className={`overview-calendar-list-item${isSelected ? ' is-selected' : ''}${isToday ? ' is-today' : ''}`}
                onClick={() => handleDayClick(day.dateKey)}
                aria-pressed={isSelected}
              >
                <div className="overview-calendar-day">{day.dateKey}</div>
                {day.dateKey <= overview.todayKey &&
                  summaries
                    .filter((summary) =>
                      isToday ? memberHasTodayActivity(summary) : memberHasPastActivity(summary),
                    )
                    .map((summary) => {
                      const member = overview.members.find((item) => item.id === summary.userId);
                      return (
                        <DayMemberActivity
                          key={summary.userId}
                          summary={summary}
                          memberName={member?.name}
                          showName
                          compact={false}
                        />
                      );
                    })}
              </button>
            );
          })}
        </div>
      </section>

      <section className="glass-panel overview-history-panel">
        <div className="overview-section-heading">
          <h2>{dict.overview.combinedHistory}</h2>
          <span className="text-muted">
            {filters.date ? t(dict.overview.showingDate, { date: filters.date }) : dict.overview.showingAllDays}
          </span>
        </div>

        <div className="overview-history-filters">
          <label>
            {dict.overview.date}
            <div className="overview-date-filter">
              <input
                className="input-field"
                type="date"
                value={filters.date ?? ''}
                onChange={(event) => navigate({ date: event.target.value || null })}
              />
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => navigate({ date: null })}
                disabled={!filters.date}
              >
                {dict.overview.allDays}
              </button>
            </div>
          </label>
          <label>
            {dict.overview.familyMember}
            <select
              className="input-field"
              value={filters.member ?? ''}
              onChange={(event) => navigate({ member: event.target.value || null })}
            >
              <option value="">{dict.overview.allMembers}</option>
              {overview.members.map((member) => (
                <option key={member.id} value={member.id}>{member.name}</option>
              ))}
            </select>
          </label>
          <label>
            {dict.overview.status}
            <select
              className="input-field"
              value={filters.status}
              onChange={(event) => navigate({ status: event.target.value as OverviewFilters['status'] })}
            >
              <option value="ALL">{dict.overview.all}</option>
              <option value="APPROVED">{dict.overview.approved}</option>
              <option value="PENDING">{dict.overview.pending}</option>
              <option value="REJECTED">{dict.overview.rejected}</option>
              <option value="USED">{dict.overview.used}</option>
            </select>
          </label>
          <label>
            {dict.overview.type}
            <select
              className="input-field"
              value={filters.missionType}
              onChange={(event) => navigate({ missionType: event.target.value as OverviewFilters['missionType'] })}
            >
              <option value="ALL">{dict.overview.all}</option>
              <option value="DAILY">{dict.overview.dailyMission}</option>
              <option value="ONE_TIME">{dict.overview.oneTimeMission}</option>
              <option value="REWARD">{dict.overview.reward}</option>
              <option value="CLAW">{dict.overview.clawPlay}</option>
            </select>
          </label>
          <label>
            {dict.overview.sort}
            <select
              className="input-field"
              value={filters.sort}
              onChange={(event) => navigate({ sort: event.target.value as HistorySort })}
            >
              <option value="date-desc">{dict.overview.sortDateDesc}</option>
              <option value="date-asc">{dict.overview.sortDateAsc}</option>
              <option value="points-desc">{dict.overview.sortPointsDesc}</option>
              <option value="points-asc">{dict.overview.sortPointsAsc}</option>
            </select>
          </label>
        </div>

        <div className="overview-history-list">
          {history.items.length === 0 && <p className="text-muted">{dict.overview.noMatchingActivity}</p>}
          {history.items.map((item) => {
            if (item.kind === 'claw') {
              return (
                <article key={`claw-${item.id}`} className="overview-history-item">
                  <div>
                    <strong>{dict.overview.clawPlay}</strong>
                    <div className="text-muted" style={{ fontSize: '0.85rem', marginTop: '0.2rem' }}>
                      {item.user.name} · {formatDateTime(historyStatusDate(item))}
                    </div>
                    <div className="text-muted" style={{ fontSize: '0.8rem' }}>
                      {item.caught ? dict.overview.clawCaught : dict.overview.clawMissed}
                    </div>
                  </div>
                  <div className="overview-history-meta">
                    <span className="btn btn-outline" style={{ padding: '0.15rem 0.65rem', fontSize: '0.75rem' }}>
                      {dict.overview.clawPlay}
                    </span>
                    <div className="status-points-spent">
                      -{item.pointsCost} {dict.common.pts}
                    </div>
                  </div>
                </article>
              );
            }

            if (item.kind === 'reward') {
              return (
                <article key={`reward-${item.id}`} className="overview-history-item">
                  <div>
                    <strong>{item.reward.title}</strong>
                    <div className="text-muted" style={{ fontSize: '0.85rem', marginTop: '0.2rem' }}>
                      {item.user.name} · {formatDateTime(historyStatusDate(item))}
                    </div>
                  </div>
                  <div className="overview-history-meta">
                    <span className="btn btn-outline" style={{ padding: '0.15rem 0.65rem', fontSize: '0.75rem' }}>
                      {dict.overview.reward}
                    </span>
                    <StatusBadge status={item.displayStatus} label={historyStatusLabel(item.displayStatus, 'reward')} />
                    <div className={item.refunded ? 'status-points-refunded' : 'status-points-spent'}>
                      -{item.pointsCost} {dict.common.pts}
                      {item.refunded ? ` · ${dict.overview.refunded}` : ''}
                    </div>
                  </div>
                </article>
              );
            }

            return (
              <article key={`mission-${item.id}`} className="overview-history-item">
                <div>
                  <strong>{item.mission.title}</strong>
                  <div className="text-muted" style={{ fontSize: '0.85rem', marginTop: '0.2rem' }}>
                    {item.user.name} · {formatDateTime(historyStatusDate(item))}
                  </div>
                  {item.mission.frequency === 'ONE_TIME' && (
                    <div className="text-muted" style={{ fontSize: '0.8rem' }}>
                      {t(dict.common.round, { round: item.round })}
                    </div>
                  )}
                </div>
                <div className="overview-history-meta">
                  <span className="btn btn-outline" style={{ padding: '0.15rem 0.65rem', fontSize: '0.75rem' }}>
                    {item.mission.frequency === 'DAILY' ? dict.common.daily : dict.common.oneTime}
                  </span>
                  <StatusBadge status={item.status} label={historyStatusLabel(item.status)} />
                  {item.status === 'APPROVED' && item.awardedPoints != null && (
                    <div className="status-points-approved">+{item.awardedPoints} {dict.common.pts}</div>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <div className="overview-pagination">
          <span>
            {history.total === 1
              ? t(dict.overview.itemCount, { count: history.total })
              : t(dict.overview.itemCountPlural, { count: history.total })}
            {' · '}
            {t(dict.overview.pageOf, { page: history.page, total: history.totalPages })}
          </span>
          <div className="overview-pagination-buttons">
            <button
              type="button"
              className="btn btn-outline"
              disabled={history.page <= 1}
              onClick={() => navigate({ page: history.page - 1 }, false)}
            >
              {dict.overview.prev}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              disabled={history.page >= history.totalPages}
              onClick={() => navigate({ page: history.page + 1 }, false)}
            >
              {dict.overview.next}
            </button>
          </div>
        </div>
        <p className="text-muted" style={{ margin: '0.75rem 0 0', fontSize: '0.85rem' }}>
          {t(dict.overview.itemsPerPage, { count: HISTORY_PAGE_SIZE })}
        </p>
      </section>
    </div>
  );
}
