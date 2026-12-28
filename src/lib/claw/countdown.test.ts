import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CLAW_RESET_MS } from './constants.ts';
import { formatClawCountdown, remainingUntilReset } from './countdown.ts';

const labels = {
  hours: 'h',
  minutes: 'm',
  seconds: 's',
  soon: 'soon',
};

describe('claw cabinet reset countdown', () => {
  it('shows hours, minutes, and seconds so the timer can tick live', () => {
    assert.equal(formatClawCountdown(CLAW_RESET_MS, labels), '3 h 00 m 00 s');
    assert.equal(formatClawCountdown(CLAW_RESET_MS - 1000, labels), '2 h 59 m 59 s');
    assert.equal(formatClawCountdown(61_000, labels), '1 m 01 s');
    assert.equal(formatClawCountdown(1_000, labels), '0 m 01 s');
  });

  it('changes every second instead of rounding up to the next minute', () => {
    const first = formatClawCountdown(90_000, labels);
    const next = formatClawCountdown(89_000, labels);
    assert.notEqual(first, next);
    assert.equal(first, '1 m 30 s');
    assert.equal(next, '1 m 29 s');
  });

  it('returns soon when the reset time has arrived', () => {
    assert.equal(formatClawCountdown(0, labels), 'soon');
    assert.equal(formatClawCountdown(-250, labels), 'soon');
  });

  it('computes remaining milliseconds from the persisted resetsAt timestamp', () => {
    const resetsAt = '2026-12-28T15:00:00.000Z';
    const now = Date.parse('2026-12-28T12:00:00.000Z');
    assert.equal(remainingUntilReset(resetsAt, now), CLAW_RESET_MS);
    assert.equal(remainingUntilReset(resetsAt, now + 1000), CLAW_RESET_MS - 1000);
  });
});
