'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  acquireClawCabinetLock,
  finishClawPlay,
  getCabinetLock,
  getPlayableClawCabinetState,
  heartbeatClawCabinetLock,
  releaseClawCabinetLock,
  startClawPlay,
} from '@/lib/claw-actions';
import { formatClawCountdown, remainingUntilReset } from '@/lib/claw/countdown';
import { CLAW_LOCK_HEARTBEAT_MS, CLAW_LOCK_TOKEN_KEY_PREFIX } from '@/lib/claw/lock-constants';
import type { CaughtDollResult, ClawCabinetState } from '@/lib/claw/types';
import { GAME_STATE } from '@/components/minigame/game/config';
import { useClawStore } from '@/components/minigame/game/store';
import { useClawInput } from '@/components/minigame/input/useClawInput';
import MinigameLoader from '@/components/minigame/MinigameLoader';
import CatchCelebration from '@/components/minigame/CatchCelebration';
import { useClawAudio } from '@/components/minigame/audio/useClawAudio';
import { useI18n } from '@/components/I18nProvider';
import { useRefreshAfterMutation } from '@/components/useRefreshAfterMutation';
import CabinetOccupiedClient from './CabinetOccupiedClient';

const CATCH_SETTLE_MS = 1800;

function lockStorageKey(cabinetId: string) {
  return `${CLAW_LOCK_TOKEN_KEY_PREFIX}${cabinetId}`;
}

export default function MinigamePlayClient({
  initialCabinet,
  initialPoints,
  initialPlayId,
}: {
  initialCabinet: ClawCabinetState;
  initialPoints: number;
  initialPlayId: string | null;
}) {
  const { dict, t, locale, getErrorMessage } = useI18n();
  const router = useRouter();
  const refreshAfterMutation = useRefreshAfterMutation();
  const gameState = useClawStore((state) => state.gameState);
  const roundActive = useClawStore((state) => state.roundActive);
  const caughtSlotIndex = useClawStore((state) => state.caughtSlotIndex);
  const beginRound = useClawStore((state) => state.beginRound);
  const requestGrab = useClawStore((state) => state.requestGrab);
  const consumeCatch = useClawStore((state) => state.consumeCatch);
  const syncCabinet = useClawStore((state) => state.syncCabinet);
  const resetSession = useClawStore((state) => state.resetSession);

  const [cabinet, setCabinet] = useState(initialCabinet);
  const [pointsBalance, setPointsBalance] = useState(initialPoints);
  const [cabinetSource, setCabinetSource] = useState(initialCabinet);
  const [pointsSource, setPointsSource] = useState(initialPoints);

  if (initialCabinet !== cabinetSource) {
    setCabinetSource(initialCabinet);
    setCabinet(initialCabinet);
  }
  if (initialPoints !== pointsSource) {
    setPointsSource(initialPoints);
    setPointsBalance(initialPoints);
  }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [caught, setCaught] = useState<CaughtDollResult | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [lockReady, setLockReady] = useState(false);
  const [occupiedBy, setOccupiedBy] = useState<string | null>(null);
  const [lockLost, setLockLost] = useState(false);
  const finishingRef = useRef(false);
  const sawBusyRef = useRef(false);
  const playIdRef = useRef<string | null>(initialPlayId);
  const resumedPlayRef = useRef<string | null>(null);
  const expiredResetKeyRef = useRef<string | null>(null);
  const lockTokenRef = useRef<string | null>(null);
  const playCost = cabinet.playCost;
  const cabinetName = locale === 'th' ? cabinet.nameTh : cabinet.nameEn;
  const { muted, toggleMute, unlock } = useClawAudio(
    gameState,
    roundActive,
    caughtSlotIndex != null || Boolean(caught),
  );

  useEffect(() => {
    syncCabinet(cabinet);
  }, [cabinet, roundActive, syncCabinet]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    return () => {
      resetSession();
    };
  }, [resetSession]);

  useEffect(() => {
    let cancelled = false;
    const key = lockStorageKey(cabinet.id);

    async function takeLock() {
      try {
        const acquired = await acquireClawCabinetLock(cabinet.id);
        if (cancelled) {
          await releaseClawCabinetLock(cabinet.id, acquired.token);
          return;
        }
        lockTokenRef.current = acquired.token;
        window.sessionStorage.setItem(key, acquired.token);
        setLockReady(true);
        setOccupiedBy(null);
        setLockLost(false);
      } catch (err) {
        const message = err instanceof Error ? err.message : '';
        if (message === 'Cabinet is being played by someone else') {
          const lock = await getCabinetLock(cabinet.id);
          setOccupiedBy(lock?.userName ?? dict.minigame.someoneElse);
          return;
        }
        setError(getErrorMessage(err));
      }
    }

    void takeLock();

    const heartbeat = window.setInterval(() => {
      const token = lockTokenRef.current;
      if (!token) return;
      void heartbeatClawCabinetLock(cabinet.id, token).catch(() => {
        setLockLost(true);
        setLockReady(false);
      });
    }, CLAW_LOCK_HEARTBEAT_MS);

    const release = () => {
      const token = lockTokenRef.current;
      if (!token) return;
      const payload = JSON.stringify({ cabinetId: cabinet.id, token, action: 'release' });
      navigator.sendBeacon?.('/api/minigame/lock', new Blob([payload], { type: 'application/json' }));
      void releaseClawCabinetLock(cabinet.id, token);
      lockTokenRef.current = null;
      window.sessionStorage.removeItem(key);
    };

    window.addEventListener('pagehide', release);
    return () => {
      cancelled = true;
      window.clearInterval(heartbeat);
      window.removeEventListener('pagehide', release);
      release();
    };
  }, [cabinet.id, dict.minigame.someoneElse, getErrorMessage]);

  const refreshCabinet = useCallback(async () => {
    const next = await getPlayableClawCabinetState(cabinet.id);
    setCabinet(next);
  }, [cabinet.id]);

  useEffect(() => {
    const remaining = remainingUntilReset(cabinet.resetsAt, Date.now());
    if (remaining > 0) {
      expiredResetKeyRef.current = null;
      const timeout = window.setTimeout(() => {
        void refreshCabinet();
      }, remaining);
      return () => window.clearTimeout(timeout);
    }

    if (expiredResetKeyRef.current === cabinet.resetsAt) return;
    expiredResetKeyRef.current = cabinet.resetsAt;
    const timeout = window.setTimeout(() => {
      void refreshCabinet();
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [cabinet.resetsAt, now, refreshCabinet]);

  const finishRound = useCallback(async () => {
    const activePlayId = playIdRef.current;
    const token = lockTokenRef.current;
    if (!activePlayId || !token || finishingRef.current) return;
    finishingRef.current = true;
    setBusy(true);
    try {
      const slotIndex = useClawStore.getState().caughtSlotIndex;
      const result = await finishClawPlay(activePlayId, slotIndex, token);
      setCabinet(result.cabinet);
      setCaught(result.caught);
      playIdRef.current = null;
      consumeCatch();
      refreshAfterMutation();
    } catch (err) {
      consumeCatch();
      setError(getErrorMessage(err));
    } finally {
      finishingRef.current = false;
      setBusy(false);
    }
  }, [consumeCatch, getErrorMessage, refreshAfterMutation]);

  useEffect(() => {
    playIdRef.current = initialPlayId;
    if (!initialPlayId) {
      resumedPlayRef.current = null;
      return;
    }
    if (!lockReady) return;
    if (resumedPlayRef.current === initialPlayId) return;
    resumedPlayRef.current = initialPlayId;
    const store = useClawStore.getState();
    if (!store.roundActive) beginRound();
  }, [beginRound, initialPlayId, lockReady]);

  useEffect(() => {
    if (!roundActive) {
      sawBusyRef.current = false;
      return;
    }
    if (gameState !== GAME_STATE.IDLE) {
      sawBusyRef.current = true;
      return;
    }
    if (!sawBusyRef.current) return;

    if (caughtSlotIndex != null) {
      void finishRound();
      return;
    }

    const timeout = window.setTimeout(() => {
      void finishRound();
    }, CATCH_SETTLE_MS);
    return () => window.clearTimeout(timeout);
  }, [caughtSlotIndex, finishRound, gameState, roundActive]);

  const handleAction = useCallback(async () => {
    if (busy || !lockReady) return;
    await unlock();
    if (gameState === GAME_STATE.DROPPING) {
      requestGrab();
      return;
    }
    if (gameState !== GAME_STATE.IDLE && gameState !== GAME_STATE.MOVING) return;
    if (pointsBalance < playCost) {
      setError(dict.errors.notEnoughPoints);
      return;
    }

    const token = lockTokenRef.current;
    if (!token) {
      setError(dict.errors.cabinetLockRequired);
      return;
    }

    setBusy(true);
    setError('');
    try {
      const result = await startClawPlay(cabinet.id, token);
      playIdRef.current = result.playId;
      resumedPlayRef.current = result.playId;
      setPointsBalance(result.pointsBalance);
      setCabinet(result.cabinet);
      syncCabinet(result.cabinet);
      beginRound();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }, [
    beginRound,
    busy,
    cabinet.id,
    dict.errors.cabinetLockRequired,
    dict.errors.notEnoughPoints,
    gameState,
    getErrorMessage,
    lockReady,
    playCost,
    pointsBalance,
    requestGrab,
    syncCabinet,
    unlock,
  ]);

  const { bindDirection } = useClawInput(() => {
    void handleAction();
  });

  const countdown = useMemo(() => {
    return formatClawCountdown(remainingUntilReset(cabinet.resetsAt, now), {
      hours: dict.minigame.hoursShort,
      minutes: dict.minigame.minutesShort,
      seconds: dict.minigame.secondsShort,
      soon: dict.minigame.resetSoon,
    });
  }, [
    cabinet.resetsAt,
    dict.minigame.hoursShort,
    dict.minigame.minutesShort,
    dict.minigame.resetSoon,
    dict.minigame.secondsShort,
    now,
  ]);

  if (occupiedBy) {
    return <CabinetOccupiedClient cabinetId={cabinet.id} occupantName={occupiedBy} />;
  }

  if (lockLost) {
    return (
      <div className="minigame-collection-page">
        <div className="glass-panel minigame-occupied-panel" data-testid="cabinet-lock-lost">
          <h1>{dict.minigame.lockLostTitle}</h1>
          <p>{dict.minigame.lockLostHint}</p>
          <button type="button" className="btn btn-primary" onClick={() => router.push('/minigame')}>
            {dict.minigame.backToCabinets}
          </button>
        </div>
      </div>
    );
  }

  const canPlay =
    lockReady &&
    !busy &&
    (gameState === GAME_STATE.IDLE || gameState === GAME_STATE.MOVING) &&
    pointsBalance >= playCost;
  const canGrab = gameState === GAME_STATE.DROPPING;
  const actionLabel =
    gameState === GAME_STATE.DROPPING
      ? dict.minigame.grab
      : t(dict.minigame.playCost, { cost: playCost });

  return (
    <div className="minigame-page">
      <div className="minigame-toolbar">
        <div className="minigame-toolbar-copy">
          <Link href="/minigame" className="btn btn-outline minigame-exit-btn" data-testid="minigame-exit">
            {dict.minigame.backToCabinets}
          </Link>
          <div>
            <h1>{cabinetName}</h1>
            <p className="text-muted">{t(dict.minigame.playSubtitle, { cost: playCost })}</p>
          </div>
        </div>
        <div className="minigame-toolbar-actions">
          <button
            type="button"
            className="btn btn-outline"
            data-testid="claw-mute-toggle"
            onClick={() => {
              void unlock();
              toggleMute();
            }}
          >
            {muted ? dict.minigame.unmuteSound : dict.minigame.muteSound}
          </button>
          <Link href="/minigame/collection" className="btn btn-outline">
            {dict.minigame.collection}
          </Link>
        </div>
      </div>

      <div className="minigame-stage">
        {lockReady ? <MinigameLoader /> : <div className="minigame-loading">{dict.minigame.lockingCabinet}</div>}
        <div className="minigame-hud">
          <div className="minigame-hud-top">
            <div className="minigame-chip">
              {pointsBalance} {dict.common.pts}
            </div>
            <div className="minigame-chip" data-testid="claw-reset-countdown" suppressHydrationWarning>
              {t(dict.minigame.resetsIn, { time: countdown })}
            </div>
            <div className="minigame-chip">
              {t(dict.minigame.dollsLeft, { count: cabinet.remainingCount })}
            </div>
          </div>

          {error ? <div className="error-banner minigame-error">{error}</div> : null}

          <div className="minigame-hud-bottom">
            <div className="minigame-joystick" aria-label={dict.minigame.controls}>
              <span />
              <button type="button" className="minigame-joy-btn" {...bindDirection(0, -1)} aria-label={dict.minigame.up}>
                ▲
              </button>
              <span />
              <button type="button" className="minigame-joy-btn" {...bindDirection(-1, 0)} aria-label={dict.minigame.left}>
                ◀
              </button>
              <button type="button" className="minigame-joy-btn" {...bindDirection(0, 1)} aria-label={dict.minigame.down}>
                ▼
              </button>
              <button type="button" className="minigame-joy-btn" {...bindDirection(1, 0)} aria-label={dict.minigame.right}>
                ▶
              </button>
            </div>
            <button
              type="button"
              className="minigame-action-btn"
              data-game-state={gameState}
              onClick={() => void handleAction()}
              disabled={!(canPlay || canGrab)}
            >
              {busy || !lockReady ? dict.common.loading : actionLabel}
            </button>
          </div>
        </div>
      </div>

      {caught ? (
        <CatchCelebration
          caught={caught}
          locale={locale}
          onClose={() => setCaught(null)}
        />
      ) : null}
    </div>
  );
}
