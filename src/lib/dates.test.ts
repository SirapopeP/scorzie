import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getFamilyDayRange, getLocalDateKey, getMissionDateKey, isValidDateKey, isValidMonthKey } from './dates.ts';
import { parseOverviewFilters, shiftMonthKey } from './overview-shared.ts';

describe('family timezone helpers', () => {
  it('maps a UTC evening instant to the next Asia/Bangkok calendar day', () => {
    assert.equal(getLocalDateKey(new Date('2026-12-15T18:30:00.000Z')), '2026-12-16');
    assert.equal(getMissionDateKey('DAILY', new Date('2026-12-15T18:30:00.000Z')), '2026-12-16');
  });

  it('keeps Bangkok midnight inside the same family day range', () => {
    const range = getFamilyDayRange('2026-12-16');
    assert.equal(range.start.toISOString(), '2026-12-15T17:00:00.000Z');
    assert.equal(range.end.toISOString(), '2026-12-16T17:00:00.000Z');
  });

  it('shifts month keys without depending on the host timezone', () => {
    assert.equal(shiftMonthKey('2026-01', -1), '2025-12');
    assert.equal(shiftMonthKey('2026-12', 1), '2027-01');
  });

  it('rejects impossible overview month and date keys', () => {
    assert.equal(isValidMonthKey('2026-12'), true);
    assert.equal(isValidMonthKey('2026-13'), false);
    assert.equal(isValidMonthKey('2026-00'), false);
    assert.equal(isValidDateKey('2026-12-15'), true);
    assert.equal(isValidDateKey('2026-02-31'), false);
    assert.equal(isValidDateKey('2026-13-01'), false);

    const filters = parseOverviewFilters({ month: '2026-13', date: '2026-02-31' });
    assert.equal(filters.month === '2026-13', false);
    assert.equal(filters.date, null);
  });
});
