/* KidRewards PWA service worker.
 * Version 3: branded cold-start shell for slow navigations.
 * Never cache API responses, Server Actions, or personalized HTML.
 * Only the static offline shell is stored, then the real page is fetched
 * by that shell and swapped in with a bypassed navigation.
 */

const SW_VERSION = 'kidrewards-sw-v3';
const SHELL_CACHE = 'kidrewards-shell-v3';
const SHELL_URL = '/offline-shell.html';
const NAVIGATION_TIMEOUT_MS = 700;
const BYPASS_PARAM = 'kr_bypass_nav';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll([SHELL_URL, '/icons/icon-192.png']))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== SHELL_CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

function isNavigationRequest(request) {
  return request.mode === 'navigate' && request.method === 'GET';
}

function isShellUrl(url) {
  return url.pathname === SHELL_URL;
}

async function navigationResponse(request) {
  const url = new URL(request.url);
  if (url.searchParams.get(BYPASS_PARAM) === '1') {
    return fetch(request);
  }

  const networkPromise = fetch(request);

  try {
    const winner = await Promise.race([
      networkPromise.then((response) => ({ type: 'network', response })),
      new Promise((resolve) => {
        setTimeout(() => resolve({ type: 'timeout' }), NAVIGATION_TIMEOUT_MS);
      }),
    ]);

    if (winner.type === 'network') {
      if (winner.response.status >= 500) {
        const shell = await caches.match(SHELL_URL);
        if (shell) return shell;
      }
      return winner.response;
    }

    const shell = await caches.match(SHELL_URL);
    if (shell) {
      networkPromise.catch(() => {});
      return shell;
    }

    return networkPromise;
  } catch {
    const shell = await caches.match(SHELL_URL);
    if (shell) return shell;
    return fetch(request);
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (url.origin !== self.location.origin) {
    return;
  }

  if (isNavigationRequest(request) && !isShellUrl(url)) {
    event.respondWith(navigationResponse(request));
    return;
  }

  event.respondWith(fetch(request));
});

function readPushPayload(event) {
  if (!event.data) {
    return {
      title: 'KidRewards',
      body: '',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      url: '/',
    };
  }

  try {
    const data = event.data.json();
    return {
      title: typeof data.title === 'string' && data.title ? data.title : 'KidRewards',
      body: typeof data.body === 'string' ? data.body : '',
      icon: typeof data.icon === 'string' && data.icon ? data.icon : '/icons/icon-192.png',
      badge: typeof data.badge === 'string' && data.badge ? data.badge : '/icons/icon-192.png',
      url: typeof data.url === 'string' && data.url ? data.url : '/',
    };
  } catch {
    return {
      title: 'KidRewards',
      body: event.data.text(),
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      url: '/',
    };
  }
}

self.addEventListener('push', (event) => {
  const payload = readPushPayload(event);
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon,
      badge: payload.badge,
      data: { url: payload.url },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/';

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      for (const client of windowClients) {
        if ('focus' in client) {
          await client.focus();
          if ('navigate' in client && typeof client.navigate === 'function') {
            await client.navigate(targetUrl);
          }
          return;
        }
      }

      await self.clients.openWindow(targetUrl);
    })(),
  );
});

self.SW_VERSION = SW_VERSION;
