import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_AVATAR_CONFIG,
  defaultAvatarConfig,
  parseAvatarConfig,
  randomAvatarConfig,
  resolveAvatarConfig,
  serializeAvatarConfig,
} from './avatar-config.ts';

describe('avatar config validation', () => {
  it('parses a valid allowlisted config and serializes it stably', () => {
    const serialized = serializeAvatarConfig(DEFAULT_AVATAR_CONFIG);
    assert.deepEqual(parseAvatarConfig(serialized), DEFAULT_AVATAR_CONFIG);
  });

  it('rejects malformed JSON, extra keys, and unknown values', () => {
    assert.throws(() => parseAvatarConfig('not-json'), /Invalid avatar configuration/);
    assert.throws(() => parseAvatarConfig('[]'), /Invalid avatar configuration/);
    assert.throws(
      () => parseAvatarConfig(JSON.stringify({ ...DEFAULT_AVATAR_CONFIG, extra: 'nope' })),
      /Invalid avatar configuration/,
    );
    assert.throws(
      () => parseAvatarConfig(JSON.stringify({ ...DEFAULT_AVATAR_CONFIG, hair: 'mohawk' })),
      /Invalid avatar configuration/,
    );
  });

  it('falls back to a seeded default when the stored config is missing or invalid', () => {
    const fallback = defaultAvatarConfig('user-123');
    assert.deepEqual(resolveAvatarConfig(null, 'user-123'), fallback);
    assert.deepEqual(resolveAvatarConfig('{"bad":true}', 'user-123'), fallback);
    assert.deepEqual(resolveAvatarConfig(undefined), DEFAULT_AVATAR_CONFIG);
  });

  it('randomizes only allowlisted values', () => {
    const randomized = randomAvatarConfig(() => 0.99);
    assert.deepEqual(parseAvatarConfig(serializeAvatarConfig(randomized)), randomized);
  });
});
