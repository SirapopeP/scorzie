/* KidRewards PWA service worker.
 * Network-only pass-through: never cache HTML, /api/*, Server Actions,
 * or session responses so login, Smart Polling, and live points stay fresh.
 */

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(fetch(event.request));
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
