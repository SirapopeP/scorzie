import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { APPLE_SPLASH_SCREENS, SPLASH_DEVICES, splashFileName } from './splash-screens.ts';

describe('apple splash screens', () => {
  it('creates a light and dark portrait image for every device size', () => {
    assert.equal(APPLE_SPLASH_SCREENS.length, SPLASH_DEVICES.length * 2);
  });

  it('uses exact pixel sizes and portrait media queries', () => {
    for (const device of SPLASH_DEVICES) {
      const width = device.cssWidth * device.dpr;
      const height = device.cssHeight * device.dpr;
      const light = APPLE_SPLASH_SCREENS.find((screen) => screen.src.endsWith(splashFileName(device, 'light')));
      const dark = APPLE_SPLASH_SCREENS.find((screen) => screen.src.endsWith(splashFileName(device, 'dark')));

      assert.ok(light);
      assert.ok(dark);
      assert.equal(light.width, width);
      assert.equal(light.height, height);
      assert.match(light.media, /orientation: portrait/);
      assert.match(light.media, /prefers-color-scheme: light/);
      assert.match(dark.media, /prefers-color-scheme: dark/);
      assert.match(light.media, new RegExp(`device-width: ${device.cssWidth}px`));
      assert.match(light.media, new RegExp(`-webkit-device-pixel-ratio: ${device.dpr}`));
    }
  });

  it('ships the generated portrait splash files', () => {
    for (const screen of APPLE_SPLASH_SCREENS) {
      assert.equal(existsSync(resolve(`public${screen.src}`)), true, screen.src);
    }
  });
});
