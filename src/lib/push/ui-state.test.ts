import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isIosDevice, isStandaloneDisplay, resolveNotificationUiState } from './ui-state.ts';

describe('notification UI state', () => {
  it('detects iPhone and iPad user agents', () => {
    assert.equal(isIosDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 'iPhone', 5), true);
    assert.equal(isIosDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 5), true);
    assert.equal(isIosDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Win32', 0), false);
  });

  it('asks iPhone Safari users to add the app to the Home Screen first', () => {
    assert.equal(
      resolveNotificationUiState({
        configured: true,
        pushSupported: false,
        notificationSupported: false,
        permission: 'unsupported',
        subscribed: false,
        ios: true,
        standalone: false,
      }),
      'ios-install',
    );
  });

  it('reports enabled, blocked, unsupported, and unconfigured states', () => {
    assert.equal(
      resolveNotificationUiState({
        configured: false,
        pushSupported: true,
        notificationSupported: true,
        permission: 'granted',
        subscribed: true,
        ios: false,
        standalone: false,
      }),
      'unconfigured',
    );
    assert.equal(
      resolveNotificationUiState({
        configured: true,
        pushSupported: false,
        notificationSupported: false,
        permission: 'unsupported',
        subscribed: false,
        ios: false,
        standalone: false,
      }),
      'unsupported',
    );
    assert.equal(
      resolveNotificationUiState({
        configured: true,
        pushSupported: true,
        notificationSupported: true,
        permission: 'denied',
        subscribed: false,
        ios: false,
        standalone: false,
      }),
      'blocked',
    );
    assert.equal(
      resolveNotificationUiState({
        configured: true,
        pushSupported: true,
        notificationSupported: true,
        permission: 'granted',
        subscribed: true,
        ios: false,
        standalone: false,
      }),
      'enabled',
    );
  });

  it('treats standalone display mode as an installed app', () => {
    assert.equal(isStandaloneDisplay({ displayModeStandalone: true }), true);
    assert.equal(isStandaloneDisplay({ displayModeStandalone: false, navigatorStandalone: true }), true);
  });
});
