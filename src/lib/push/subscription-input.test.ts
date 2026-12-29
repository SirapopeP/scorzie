import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  parseLocaleUpdateInput,
  parsePushSubscriptionInput,
  parseUnsubscribeInput,
} from './subscription-input.ts';

describe('push subscription input', () => {
  it('reads endpoint, keys, locale, and user agent', () => {
    const parsed = parsePushSubscriptionInput(
      {
        endpoint: ' https://push.example/sub ',
        keys: { p256dh: 'p256', auth: 'auth' },
        locale: 'th',
      },
      'KidRewardsTest/1.0',
    );
    assert.deepEqual(parsed, {
      endpoint: 'https://push.example/sub',
      p256dh: 'p256',
      auth: 'auth',
      locale: 'th',
      userAgent: 'KidRewardsTest/1.0',
    });
  });

  it('rejects incomplete subscriptions and unsubscribe payloads', () => {
    assert.equal(parsePushSubscriptionInput({ endpoint: 'https://push.example/sub' }), null);
    assert.equal(parseUnsubscribeInput({}), null);
    assert.deepEqual(parseUnsubscribeInput({ endpoint: 'https://push.example/sub' }), {
      endpoint: 'https://push.example/sub',
    });
    assert.deepEqual(parseLocaleUpdateInput({ locale: 'th' }), { locale: 'th' });
  });
});
