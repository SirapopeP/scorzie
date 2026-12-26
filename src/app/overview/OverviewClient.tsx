'use client';

import { useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import StatusBadge from '@/components/StatusBadge';
import { getFamilyWeekday } from '@/lib/dates';
import {
  HISTORY_PAGE_SIZE,
  shiftMonthKey,
  type FamilyHistoryResult,
  type FamilyOverviewData,
  type HistorySort,
  type OverviewFilters,
  type OverviewMember,
} from '@/lib/overview-shared';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function formatMonthLabel(monthKey: string) {
  const [year, month] = monthKey.split('-').map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
  });
}

function formatDateTime(value: Date | string) {
  return new Date(value).toLocaleString('en-GB', { timeZone: 'Asia/Bangkok' });
}

function formatDayLabel(dateKey: string) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

type ChartMetric = 'points' | 'completed';

function niceChartMax(value: number) {
  if (value <= 4) return 4;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  return Math.ceil(value / magnitude) * magnitude;
}

function memberHasPastActivity(summary: FamilyOverviewData['days'][number]['members'][number]) {
  return summary.pointsEarned > 0 || summary.oneTimeCompleted > 0 || summary.dailyCompleted > 0;
}

function memberHasTodayActivity(summary: FamilyOverviewData['days'][number]['members'][number]) {
  return memberHasPastActivity(summary) || summary.dailyTotal > 0;
}

function historyStatusDate(item: FamilyHistoryResult['items'][number]) {
  if (item.status === 'PENDING') return item.submittedAt;
  return item.reviewedAt ?? item.submittedAt;
}

function historyStatusLabel(status: string) {
  if (status === 'APPROVED') return 'Approved';
  if (status === 'REJECTED') return 'Rejected';
  if (status === 'PENDING') return 'Pending';
  return status;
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
  const [activeDateKey, setActiveDateKey] = useState<string | null>(null);
  const enabledMembers = overview.members.filter((member) => enabledMemberIds.has(member.id));
  const series = enabledMembers.map((member) => {
    const memberIndex = overview.members.findIndex((item) => item.id === member.id);
    return {
      member,
      color: memberColor(memberIndex),
      values: overview.dailyTrend.map((day) =>
        metric === 'points'
          ? day.pointsByUser[member.id] ?? 0
          : day.completedByUser[member.id] ?? 0,
      ),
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

  return (
    <div className="overview-chart-interactive">
      <svg
        className="overview-trend"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        tabIndex={0}
        aria-label={metric === 'points' ? 'Daily points earned this month' : 'Daily completed missions this month'}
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
            return (
              <div key={member.id} className="overview-chart-tooltip-row">
                <span className="overview-member-dot" style={{ background: memberColor(memberIndex) }} />
                <span>{member.name}</span>
                <span>+{activeDay.pointsByUser[member.id] ?? 0} pts</span>
                <span>
                  {activeDay.completedByUser[member.id] ?? 0}{' '}
                  {(activeDay.completedByUser[member.id] ?? 0) === 1 ? 'mission' : 'missions'}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function OverviewClient({
  overview,
  history,
  filters,
}: {
  overview: FamilyOverviewData;
  history: FamilyHistoryResult;
  filters: OverviewFilters;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [chartMetric, setChartMetric] = useState<ChartMetric>('points');
  const [enabledMemberIds, setEnabledMemberIds] = useState<string[]>(() =>
    overview.members.map((member) => member.id),
  );

  const enabledMemberIdSet = useMemo(() => new Set(enabledMemberIds), [enabledMemberIds]);
  const hiddenMemberCount = overview.members.length - enabledMemberIds.length;

  const toggleMember = (memberId: string) => {
    setEnabledMemberIds((current) => {
      if (current.includes(memberId)) {
        if (current.length === 1) return current;
        return current.filter((id) => id !== memberId);
      }
      return [...current, memberId];
    });
  };

  const visibleMembers = useMemo(() => {
    if (!filters.calendarMember) return overview.members;
    return overview.members.filter((member) => member.id === filters.calendarMember);
  }, [filters.calendarMember, overview.members]);

  const navigate = (patch: Partial<OverviewFilters>, resetPage = true) => {
    const query = buildQuery(filters, patch, resetPage);
    router.push(query ? `${pathname}?${query}` : pathname);
  };

  const handleDayClick = (dateKey: string) => {
    navigate({ date: filters.date === dateKey ? null : dateKey });
  };

  const leadingEmptyDays = mondayFirstOffset(overview.month);

  return (
    <div className="overview-page">
      <h1 style={{ marginBottom: '0.5rem' }}>Family Overview</h1>
      <p className="text-muted" style={{ marginBottom: '1.5rem' }}>
        Points, completed missions, and daily progress for everyone in the family.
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
                <span className="overview-member-dot" style={{ background: memberColor(index) }} />
                <span className="text-muted">{member.role === 'PARENT' ? 'Parent' : 'Child'}</span>
              </div>
              <h2 style={{ margin: '0.25rem 0 0.75rem' }}>{member.name}</h2>
              <div className="overview-summary-stat">
                <span>Current points</span>
                <strong>{member.pointsBalance} pts</strong>
              </div>
              <div className="overview-summary-stat">
                <span>Completed missions</span>
                <strong>{member.completedMissions} missions</strong>
              </div>
            </button>
          );
        })}
      </section>
      <p className="text-muted overview-toggle-hint">
        Click a member card to show or hide that person on the graph.
        {hiddenMemberCount > 0 && (
          <>
            {' '}
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setEnabledMemberIds(overview.members.map((member) => member.id))}
            >
              Show all
            </button>
          </>
        )}
      </p>

      <section className="overview-charts">
        <article className="glass-panel overview-chart-card">
          <h2>Current points</h2>
          <BarChart
            members={overview.members}
            values={overview.members.map((member) => member.pointsBalance)}
            suffix="pts"
          />
        </article>
        <article className="glass-panel overview-chart-card">
          <h2>Completed missions</h2>
          <BarChart
            members={overview.members}
            values={overview.members.map((member) => member.completedMissions)}
            suffix=""
          />
        </article>
        <article className="glass-panel overview-chart-card overview-chart-wide">
          <div className="overview-section-heading">
            <h2>{chartMetric === 'points' ? 'Daily points earned' : 'Daily completed missions'}</h2>
            <div className="overview-metric-toggle" role="group" aria-label="Graph metric">
              <button
                type="button"
                className={`btn ${chartMetric === 'points' ? 'btn-primary' : 'btn-outline'}`}
                aria-pressed={chartMetric === 'points'}
                onClick={() => setChartMetric('points')}
              >
                Points earned
              </button>
              <button
                type="button"
                className={`btn ${chartMetric === 'completed' ? 'btn-primary' : 'btn-outline'}`}
                aria-pressed={chartMetric === 'completed'}
                onClick={() => setChartMetric('completed')}
              >
                Completed missions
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
          <h2>Daily summary</h2>
          <div className="overview-calendar-controls">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate({ month: shiftMonthKey(overview.month, -1), date: null })}
            >
              Previous
            </button>
            <strong>{formatMonthLabel(overview.month)}</strong>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate({ month: shiftMonthKey(overview.month, 1), date: null })}
            >
              Next
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate({ month: overview.todayKey.slice(0, 7), date: overview.todayKey })}
            >
              Today
            </button>
          </div>
        </div>

        <div className="overview-filter-row">
          <label>
            Calendar member
            <select
              className="input-field"
              value={filters.calendarMember ?? ''}
              onChange={(event) => navigate({ calendarMember: event.target.value || null }, false)}
            >
              <option value="">All members</option>
              {overview.members.map((member) => (
                <option key={member.id} value={member.id}>{member.name}</option>
              ))}
            </select>
          </label>
          {filters.date && (
            <button type="button" className="btn btn-outline" onClick={() => navigate({ date: null })}>
              Clear date
            </button>
          )}
        </div>

        <div className="overview-calendar-weekdays">
          {WEEKDAYS.map((day) => (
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
                        <div key={summary.userId} className="overview-calendar-member">
                          {visibleMembers.length > 1 && <strong>{member?.name}</strong>}
                          {summary.pointsEarned > 0 && (
                            <span className="status-points-approved">+{summary.pointsEarned} pts</span>
                          )}
                          {summary.oneTimeCompleted > 0 && (
                            <span>{summary.oneTimeCompleted} one-time</span>
                          )}
                          {(summary.dailyTotal > 0 || summary.dailyCompleted > 0) && (
                            <span>{summary.dailyCompleted}/{summary.dailyTotal} daily</span>
                          )}
                        </div>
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
                        <div key={summary.userId} className="overview-calendar-list-member">
                          <strong>{member?.name}</strong>
                          {summary.pointsEarned > 0 && (
                            <span className="status-points-approved">+{summary.pointsEarned} pts</span>
                          )}
                          {summary.oneTimeCompleted > 0 && (
                            <span>{summary.oneTimeCompleted} one-time</span>
                          )}
                          {(summary.dailyTotal > 0 || summary.dailyCompleted > 0) && (
                            <span>{summary.dailyCompleted}/{summary.dailyTotal} daily</span>
                          )}
                        </div>
                      );
                    })}
              </button>
            );
          })}
        </div>
      </section>

      <section className="glass-panel overview-history-panel">
        <div className="overview-section-heading">
          <h2>Combined Family History</h2>
          <span className="text-muted">
            {filters.date ? `Showing ${filters.date}` : 'Showing all days'}
          </span>
        </div>

        <div className="overview-history-filters">
          <label>
            Date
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
                All days
              </button>
            </div>
          </label>
          <label>
            Family member
            <select
              className="input-field"
              value={filters.member ?? ''}
              onChange={(event) => navigate({ member: event.target.value || null })}
            >
              <option value="">All members</option>
              {overview.members.map((member) => (
                <option key={member.id} value={member.id}>{member.name}</option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select
              className="input-field"
              value={filters.status}
              onChange={(event) => navigate({ status: event.target.value as OverviewFilters['status'] })}
            >
              <option value="ALL">All</option>
              <option value="APPROVED">Approved</option>
              <option value="PENDING">Pending</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </label>
          <label>
            Mission type
            <select
              className="input-field"
              value={filters.missionType}
              onChange={(event) => navigate({ missionType: event.target.value as OverviewFilters['missionType'] })}
            >
              <option value="ALL">All</option>
              <option value="DAILY">Daily</option>
              <option value="ONE_TIME">One-time</option>
            </select>
          </label>
          <label>
            Sort
            <select
              className="input-field"
              value={filters.sort}
              onChange={(event) => navigate({ sort: event.target.value as HistorySort })}
            >
              <option value="date-desc">Date: Newest first</option>
              <option value="date-asc">Date: Oldest first</option>
              <option value="points-desc">Points: Highest first</option>
              <option value="points-asc">Points: Lowest first</option>
            </select>
          </label>
        </div>

        <div className="overview-history-list">
          {history.items.length === 0 && <p className="text-muted">No mission activity matches these filters.</p>}
          {history.items.map((item) => (
            <article key={item.id} className="overview-history-item">
              <div>
                <strong>{item.mission.title}</strong>
                <div className="text-muted" style={{ fontSize: '0.85rem', marginTop: '0.2rem' }}>
                  {item.user.name} · {formatDateTime(historyStatusDate(item))}
                </div>
                {item.mission.frequency === 'ONE_TIME' && (
                  <div className="text-muted" style={{ fontSize: '0.8rem' }}>Round {item.round}</div>
                )}
              </div>
              <div className="overview-history-meta">
                <span className="btn btn-outline" style={{ padding: '0.15rem 0.65rem', fontSize: '0.75rem' }}>
                  {item.mission.frequency === 'DAILY' ? 'Daily' : 'One-time'}
                </span>
                <StatusBadge status={item.status} label={historyStatusLabel(item.status)} />
                {item.status === 'APPROVED' && item.awardedPoints != null && (
                  <div className="status-points-approved">+{item.awardedPoints} pts</div>
                )}
              </div>
            </article>
          ))}
        </div>

        <div className="overview-pagination">
          <span>
            {history.total} item{history.total === 1 ? '' : 's'} · Page {history.page} of {history.totalPages}
          </span>
          <div className="overview-pagination-buttons">
            <button
              type="button"
              className="btn btn-outline"
              disabled={history.page <= 1}
              onClick={() => navigate({ page: history.page - 1 }, false)}
            >
              Prev
            </button>
            <button
              type="button"
              className="btn btn-outline"
              disabled={history.page >= history.totalPages}
              onClick={() => navigate({ page: history.page + 1 }, false)}
            >
              Next
            </button>
          </div>
        </div>
        <p className="text-muted" style={{ margin: '0.75rem 0 0', fontSize: '0.85rem' }}>
          {HISTORY_PAGE_SIZE} items per page
        </p>
      </section>
    </div>
  );
}
