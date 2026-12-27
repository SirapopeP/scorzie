import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DESKTOP_SITE_VIEWPORT,
  MOBILE_VIEWPORT,
  formatViewportContent,
  isMobileUserAgent,
  resolveViewport,
} from './viewport.ts';

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const IPHONE_DESKTOP_SITE =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15';
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.6261.64 Mobile Safari/537.36';
const ANDROID_DESKTOP_SITE =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.6261.64 Safari/537.36';
const DESKTOP_CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.6261.64 Safari/537.36';
const DESKTOP_SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15';
const IPAD_SAFARI =
  'Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
const ANDROID_TABLET =
  'Mozilla/5.0 (Linux; Android 13; SM-X810) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.6261.64 Safari/537.36';

describe('isMobileUserAgent', () => {
  it('treats iPhone Safari as mobile', () => {
    assert.equal(isMobileUserAgent(IPHONE_SAFARI), true);
  });

  it('treats iPhone Request Desktop Website Macintosh UA as desktop', () => {
    assert.equal(isMobileUserAgent(IPHONE_DESKTOP_SITE), false);
  });

  it('treats Android Chrome phone UA as mobile', () => {
    assert.equal(isMobileUserAgent(ANDROID_CHROME), true);
  });

  it('treats Android Desktop site UA with Sec-CH-UA-Mobile ?0 as desktop', () => {
    assert.equal(isMobileUserAgent(ANDROID_DESKTOP_SITE, '?0'), false);
  });

  it('treats Android Desktop site UA without the client hint as desktop', () => {
    assert.equal(isMobileUserAgent(ANDROID_DESKTOP_SITE), false);
  });

  it('treats real desktop Chrome and Safari as desktop', () => {
    assert.equal(isMobileUserAgent(DESKTOP_CHROME), false);
    assert.equal(isMobileUserAgent(DESKTOP_SAFARI), false);
    assert.equal(isMobileUserAgent(DESKTOP_CHROME, '?0'), false);
  });

  it('honors Sec-CH-UA-Mobile ?1 even when the UA looks desktop-like', () => {
    assert.equal(isMobileUserAgent(ANDROID_DESKTOP_SITE, '?1'), true);
  });

  it('excludes iPad and Android tablets from the mobile viewport', () => {
    assert.equal(isMobileUserAgent(IPAD_SAFARI), false);
    assert.equal(isMobileUserAgent(ANDROID_TABLET), false);
  });

  it('defaults missing User-Agent to the mobile viewport', () => {
    assert.equal(isMobileUserAgent(null), true);
    assert.equal(isMobileUserAgent(''), true);
  });
});

describe('resolveViewport', () => {
  it('returns the standard mobile viewport for phone browsing', () => {
    assert.deepEqual(resolveViewport(IPHONE_SAFARI), MOBILE_VIEWPORT);
    assert.equal(
      formatViewportContent(resolveViewport(IPHONE_SAFARI)),
      'width=device-width, initial-scale=1, viewport-fit=cover',
    );
    assert.equal(
      formatViewportContent(resolveViewport(ANDROID_CHROME)),
      'width=device-width, initial-scale=1, viewport-fit=cover',
    );
  });

  it('returns a 1200px desktop viewport without locking scale', () => {
    const iphoneDesktop = resolveViewport(IPHONE_DESKTOP_SITE);
    const androidDesktop = resolveViewport(ANDROID_DESKTOP_SITE, '?0');

    assert.deepEqual(iphoneDesktop, DESKTOP_SITE_VIEWPORT);
    assert.equal(iphoneDesktop.width, 1200);
    assert.equal(iphoneDesktop.initialScale, undefined);
    assert.equal(iphoneDesktop.maximumScale, undefined);
    assert.equal(formatViewportContent(iphoneDesktop), 'width=1200, viewport-fit=cover');
    assert.equal(formatViewportContent(androidDesktop), 'width=1200, viewport-fit=cover');
    assert.equal(
      formatViewportContent(resolveViewport(DESKTOP_CHROME)),
      'width=1200, viewport-fit=cover',
    );
  });
});
