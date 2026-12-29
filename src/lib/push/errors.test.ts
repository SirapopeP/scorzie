import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { describePushError, isGonePushSubscription } from './errors.ts';

describe('push send errors', () => {
  it('treats 404 and 410 as gone subscriptions', () => {
    assert.equal(isGonePushSubscription({ statusCode: 404 }), true);
    assert.equal(isGonePushSubscription({ statusCode: 410 }), true);
    assert.equal(isGonePushSubscription({ statusCode: 500 }), false);
  });

  it('does not include VAPID material in logged error text', () => {
    assert.equal(describePushError({ statusCode: 410 }), 'status 410');
    assert.equal(describePushError(new Error('bad VAPID_PRIVATE_KEY value')), 'bad [redacted] value');
    assert.equal(describePushError(new Error('setVapidDetails missing')), 'setVapidDetails missing');
  });
});
