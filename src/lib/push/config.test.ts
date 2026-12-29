import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { getVapidPublicKey, isPushConfigured } from './config.ts';

const ORIGINAL = {
  VAPID_PUBLIC_KEY: process.env.VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY,
  VAPID_SUBJECT: process.env.VAPID_SUBJECT,
};

afterEach(() => {
  for (const [key, value] of Object.entries(ORIGINAL)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe('VAPID config', () => {
  it('disables push when any key is missing', () => {
    delete process.env.VAPID_PUBLIC_KEY;
    delete process.env.VAPID_PRIVATE_KEY;
    delete process.env.VAPID_SUBJECT;
    assert.equal(isPushConfigured(), false);
    assert.equal(getVapidPublicKey(), null);
  });

  it('exposes only the public key when fully configured', () => {
    process.env.VAPID_PUBLIC_KEY = 'public-test-key';
    process.env.VAPID_PRIVATE_KEY = 'private-test-key';
    process.env.VAPID_SUBJECT = 'mailto:test@example.com';
    assert.equal(isPushConfigured(), true);
    assert.equal(getVapidPublicKey(), 'public-test-key');
  });
});
