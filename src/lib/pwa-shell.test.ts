import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

const sw = readFileSync(resolve('public/sw.js'), 'utf8');
const shell = readFileSync(resolve('public/offline-shell.html'), 'utf8');

describe('PWA cold-start shell', () => {
  it('versions the service worker and caches only the static shell', () => {
    assert.match(sw, /kidrewards-sw-v3/);
    assert.match(sw, /kidrewards-shell-v3/);
    assert.match(sw, /\/offline-shell\.html/);
    assert.match(sw, /request\.mode === 'navigate'/);
    assert.equal(sw.includes('cache.put'), false);
    assert.match(sw, /addEventListener\('push'/);
  });

  it('keeps the offline shell free of personalized markup and retries the current URL', () => {
    assert.match(shell, /กำลังเปิด KidRewards/);
    assert.match(shell, /Opening KidRewards/);
    assert.match(shell, /credentials: 'include'/);
    assert.match(shell, /kr_bypass_nav/);
    assert.match(shell, /window.location.replace/);
    assert.match(sw, /kr_bypass_nav/);
    assert.match(shell, /prefers-reduced-motion/);
    assert.equal(shell.includes('/api/'), false);
  });
});
