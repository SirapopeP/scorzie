'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

const POLL_INTERVAL_MS = 7000;
const IMMEDIATE_CHECK_THROTTLE_MS = 1500;
const BUSY_RETRY_MS = 400;

function canPollNow() {
  return document.visibilityState === 'visible' && navigator.onLine;
}

function isFormField(element: Element | null) {
  if (!(element instanceof HTMLElement) || element === document.body) {
    return false;
  }

  const tag = element.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }

  return element.isContentEditable;
}

const RECENT_TYPING_MS = 2000;
let lastTypedAt = 0;

function markTyped() {
  lastTypedAt = Date.now();
}

function isUserBusy() {
  if (document.querySelector('.modal-overlay, dialog[open], [role="dialog"]')) {
    return true;
  }

  if (!isFormField(document.activeElement)) {
    return false;
  }

  // A focused field after submit should not block live updates forever.
  return Date.now() - lastTypedAt < RECENT_TYPING_MS;
}

export default function SmartPolling() {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    let intervalId: number | null = null;
    let busyRetryId: number | null = null;
    let inFlight = false;
    let queuedCheck = false;
    let lastCheckAt = 0;
    let knownVersion: string | null = null;
    let pendingRefresh = false;

    const clearBusyRetry = () => {
      if (busyRetryId !== null) {
        window.clearTimeout(busyRetryId);
        busyRetryId = null;
      }
    };

    const applyRefreshIfReady = () => {
      if (cancelled || !pendingRefresh || !canPollNow()) {
        return;
      }

      if (isUserBusy()) {
        if (busyRetryId === null) {
          busyRetryId = window.setTimeout(() => {
            busyRetryId = null;
            applyRefreshIfReady();
          }, BUSY_RETRY_MS);
        }
        return;
      }

      pendingRefresh = false;
      clearBusyRetry();
      router.refresh();
    };

    const checkVersion = async (options?: { immediate?: boolean }) => {
      if (cancelled || !canPollNow()) {
        return;
      }

      const now = Date.now();
      if (options?.immediate && now - lastCheckAt < IMMEDIATE_CHECK_THROTTLE_MS) {
        return;
      }

      if (inFlight) {
        queuedCheck = true;
        return;
      }

      inFlight = true;
      lastCheckAt = now;

      try {
        const response = await fetch('/api/sync', {
          method: 'GET',
          cache: 'no-store',
          credentials: 'same-origin',
          headers: { Accept: 'application/json' },
        });

        if (cancelled || !canPollNow()) {
          return;
        }

        if (response.status === 401) {
          return;
        }

        if (!response.ok) {
          return;
        }

        const data = (await response.json()) as { version?: unknown };
        if (typeof data.version !== 'string' || data.version.length === 0) {
          return;
        }

        if (knownVersion === null) {
          knownVersion = data.version;
          return;
        }

        if (data.version !== knownVersion) {
          knownVersion = data.version;
          pendingRefresh = true;
          applyRefreshIfReady();
        }
      } catch {
        // Network errors should not interrupt the page; the next visible poll retries.
      } finally {
        inFlight = false;
        if (queuedCheck && canPollNow() && !cancelled) {
          queuedCheck = false;
          void checkVersion();
        } else {
          queuedCheck = false;
        }
      }
    };

    const stopPolling = () => {
      if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
    };

    const startPolling = () => {
      if (intervalId !== null || !canPollNow()) {
        return;
      }

      intervalId = window.setInterval(() => {
        void checkVersion();
      }, POLL_INTERVAL_MS);
    };

    const handleVisibilityOrFocus = () => {
      if (!canPollNow()) {
        stopPolling();
        return;
      }

      startPolling();
      void checkVersion({ immediate: true });
      applyRefreshIfReady();
    };

    const handleOffline = () => {
      stopPolling();
    };

    const handleOnline = () => {
      handleVisibilityOrFocus();
    };

    const handleInteractionEnd = () => {
      window.setTimeout(() => {
        applyRefreshIfReady();
      }, 0);
    };

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('focusout', handleInteractionEnd);
    document.addEventListener('input', markTyped);
    document.addEventListener('keydown', markTyped);

    const observer = new MutationObserver(() => {
      applyRefreshIfReady();
    });
    observer.observe(document.body, { childList: true, subtree: true });

    if (canPollNow()) {
      startPolling();
      void checkVersion();
    }

    return () => {
      cancelled = true;
      stopPolling();
      clearBusyRetry();
      observer.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('focusout', handleInteractionEnd);
      document.removeEventListener('input', markTyped);
      document.removeEventListener('keydown', markTyped);
    };
  }, [router]);

  return null;
}
