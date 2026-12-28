'use client';

import { useSyncExternalStore } from 'react';
import type { TimePoolView } from '@/lib/time-pool';

let clockNow = 0;
const clockListeners = new Set<() => void>();
let clockIntervalId: number | null = null;

function emitClock() {
  clockNow = Date.now();
  for (const listener of clockListeners) {
    listener();
  }
}

function subscribeToClock(onStoreChange: () => void) {
  clockListeners.add(onStoreChange);
  if (clockIntervalId === null) {
    clockNow = Date.now();
    clockIntervalId = window.setInterval(emitClock, 250);
  }

  return () => {
    clockListeners.delete(onStoreChange);
    if (clockListeners.size === 0 && clockIntervalId !== null) {
      window.clearInterval(clockIntervalId);
      clockIntervalId = null;
    }
  };
}

function subscribeIdle() {
  return () => {};
}

function getClientNow() {
  return clockNow;
}

export function useLiveTimePoolSeconds(pool: TimePoolView): number {
  const serverNow = Date.parse(pool.serverNow);
  const now = useSyncExternalStore(
    pool.runningSince ? subscribeToClock : subscribeIdle,
    getClientNow,
    () => 0,
  );

  if (!pool.runningSince) {
    return Math.max(0, pool.remainingSeconds);
  }

  const elapsedSeconds = Math.max(0, Math.floor(((now || serverNow) - serverNow) / 1000));
  return Math.max(0, pool.remainingSeconds - elapsedSeconds);
}
