'use client';

import { useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import AppLoadingScreen from '@/components/AppLoadingScreen';

function isModifiedClick(event: MouseEvent) {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
}

function routeKeyFrom(pathname: string, search: string) {
  return search ? `${pathname}?${search}` : pathname;
}

export default function RouteLoadingOverlay() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = routeKeyFrom(pathname, searchParams.toString());
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const pending = pendingHref !== null && pendingHref !== routeKey;

  useEffect(() => {
    if (!pending) return;
    const timeoutId = window.setTimeout(() => setPendingHref(null), 8000);
    return () => window.clearTimeout(timeoutId);
  }, [pending]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || isModifiedClick(event)) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest('a');
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;

      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return;

      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;

      const nextKey = routeKeyFrom(url.pathname, url.searchParams.toString());
      if (nextKey === routeKeyFrom(window.location.pathname, window.location.search.replace(/^\?/, ''))) {
        return;
      }

      setPendingHref(nextKey);
    };

    const onPopState = () => {
      setPendingHref(routeKeyFrom(window.location.pathname, window.location.search.replace(/^\?/, '')));
    };

    document.addEventListener('click', onClick);
    window.addEventListener('popstate', onPopState);
    return () => {
      document.removeEventListener('click', onClick);
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  if (!pending) return null;
  return <AppLoadingScreen overlay />;
}
