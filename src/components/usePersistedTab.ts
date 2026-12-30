'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

function subscribeToStorage(onStoreChange: () => void) {
  window.addEventListener('storage', onStoreChange);
  return () => window.removeEventListener('storage', onStoreChange);
}

export function usePersistedTab<T extends string>({
  storageKey,
  allowed,
  fallback,
  parse,
}: {
  storageKey: string;
  allowed: readonly T[];
  fallback: T;
  parse: (value: string | null | undefined) => T | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const allowedKey = allowed.join('|');
  const urlTab = parse(searchParams.get('tab'));
  const storedValue = useSyncExternalStore(
    subscribeToStorage,
    () => window.localStorage.getItem(storageKey),
    () => null,
  );
  const storedTab = parse(storedValue);
  const allowedTabs = allowedKey.split('|') as T[];
  const tab =
    urlTab && allowedTabs.includes(urlTab)
      ? urlTab
      : storedTab && allowedTabs.includes(storedTab)
        ? storedTab
        : fallback;

  const setTab = useCallback(
    (next: T) => {
      const nextAllowed = allowedKey.split('|') as T[];
      if (!nextAllowed.includes(next)) return;
      window.localStorage.setItem(storageKey, next);
      window.dispatchEvent(new Event('storage'));
      const params = new URLSearchParams(searchParams.toString());
      params.set('tab', next);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [allowedKey, pathname, router, searchParams, storageKey],
  );

  return [tab, setTab] as const;
}
