'use client';

import { useEffect } from 'react';

export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    const url = new URL(window.location.href);
    if (url.searchParams.has('kr_bypass_nav')) {
      url.searchParams.delete('kr_bypass_nav');
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    }

    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .catch((error: unknown) => {
        console.error('KidRewards service worker registration failed', error);
      });
  }, []);

  return null;
}
