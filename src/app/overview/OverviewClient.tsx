'use client';

import { useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import StatusBadge from '@/components/StatusBadge';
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
  return new Date(value).toLocaleString('en-GB');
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
  const [year, month] = monthKey.split('-').map(Number);
  const weekday = new Date(year, month - 1, 1).getDay();
  return weekday === 0 ? 6 : weekday - 1;
}

function memberColor(index: number) {
  const palette = [
    'var(--primary)',
    'var(--secondary)',
    'var(--success)',
    'var(--warning)',
    'var(--danger)',
  ];
  return palette[index % palette.length];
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
  memberId,
}: {
  overview: FamilyOverviewData;
  memberId: string | null;
}) {
  const points = overview.dailyTrend.map((day) => {
    if (memberId) return day.pointsByUser[memberId] ?? 0;
    return Object.values(day.pointsByUser).reduce((sum, value) => sum + value, 0);
  });
  const max = Math.max(1, ...points);
  const width = 640;
  const height = 180;
  const padding = { top: 16, right: 12, bottom: 28, left: 28 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;
  const step = points.length > 1 ? innerWidth / (points.length - 1) : innerWidth;

  const coordinates = points.map((value, index) => {
    const x = padding.left + index * step;
    const y = padding.top + innerHeight - (value / max) * innerHeight;
    return { x, y, value, dateKey: overview.dailyTrend[index]?.dateKey ?? '' };
  });

  const line = coordinates.map((point) => `${point.x},${point.y}`).join(' ');
  const area = [
    `${padding.left},${padding.top + innerHeight}`,
    ...coordinates.map((point) => `${point.x},${point.y}`),
    `${padding.left + innerWidth},${padding.top + innerHeight}`,
  ].join(' ');

  return (
    <svg
      className="overview-trend"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Daily points earned this month"
    >
      <line
        x1={padding.left}
        y1={padding.top + innerHeight}
        x2={padding.left + innerWidth}
        y2={padding.top + innerHeight}
        stroke="var(--border)"
      />
      <polygon points={area} fill="color-mix(in srgb, var(--primary) 18%, transparent)" />
      <polyline
        points={line}
        fill="none"
        stroke="var(--primary)"
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {coordinates.map((point) => (
        <g key={point.dateKey}>
          <circle cx={point.x} cy={point.y} r="3.5" fill="var(--primary)" />
          {Number(point.dateKey.slice(-2)) % 5 === 1 || point.dateKey.endsWith('-01') ? (
            <text
              x={point.x}
              y={height - 8}
              textAnchor="middle"
              fill="var(--text-secondary)"
              fontSize="10"
            >
              {Number(point.dateKey.slice(-2))}
            </text>
          ) : null}
        </g>
      ))}
    </svg>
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
        {overview.members.map((member) => (
          <article key={member.id} className="glass-panel overview-summary-card">
            <div className="text-muted">{member.role === 'PARENT' ? 'Parent' : 'Child'}</div>
            <h2 style={{ margin: '0.25rem 0 0.75rem' }}>{member.name}</h2>
            <div className="overview-summary-stat">
              <span>Current points</span>
              <strong>{member.pointsBalance} pts</strong>
            </div>
            <div className="overview-summary-stat">
              <span>Completed missions</span>
              <strong>{member.completedMissions}</strong>
            </div>
          </article>
        ))}
      </section>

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
            <h2>Daily points earned</h2>
            <span className="text-muted">{formatMonthLabel(overview.month)}</span>
          </div>
          <DailyTrendChart overview={overview} memberId={filters.calendarMember} />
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
                {summaries.map((summary) => {
                  const member = overview.members.find((item) => item.id === summary.userId);
                  return (
                    <div key={summary.userId} className="overview-calendar-member">
                      {visibleMembers.length > 1 && <strong>{member?.name}</strong>}
                      <span className="status-points-approved">+{summary.pointsEarned} pts</span>
                      <span>{summary.oneTimeCompleted} one-time</span>
                      <span>{summary.dailyCompleted}/{summary.dailyTotal} daily</span>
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
                {summaries.map((summary) => {
                  const member = overview.members.find((item) => item.id === summary.userId);
                  return (
                    <div key={summary.userId} className="overview-calendar-list-member">
                      <strong>{member?.name}</strong>
                      <span className="status-points-approved">+{summary.pointsEarned} pts</span>
                      <span>{summary.oneTimeCompleted} one-time</span>
                      <span>{summary.dailyCompleted}/{summary.dailyTotal} daily</span>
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
