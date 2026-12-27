import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getFamilyDayRange, getLocalDateKey, getMissionDateKey } from './dates.ts';
import { shiftMonthKey } from './overview-shared.ts';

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
});
