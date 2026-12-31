'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { finishClawPlay, getPlayableClawCabinetState, startClawPlay } from '@/lib/claw-actions';
import { formatClawCountdown, remainingUntilReset } from '@/lib/claw/countdown';
import type { CaughtDollResult, ClawCabinetState } from '@/lib/claw/types';
import { GAME_STATE } from '@/components/minigame/game/config';
import { useClawStore } from '@/components/minigame/game/store';
import { useClawInput } from '@/components/minigame/input/useClawInput';
import MinigameLoader from '@/components/minigame/MinigameLoader';
import CatchCelebration from '@/components/minigame/CatchCelebration';
import { useI18n } from '@/components/I18nProvider';
import { useRefreshAfterMutation } from '@/components/useRefreshAfterMutation';

const CATCH_SETTLE_MS = 1800;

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
  const finishingRef = useRef(false);
  const sawBusyRef = useRef(false);
  const playIdRef = useRef<string | null>(initialPlayId);
  const resumedPlayRef = useRef<string | null>(null);
  const expiredResetKeyRef = useRef<string | null>(null);
  const playCost = cabinet.playCost;
  const cabinetName = locale === 'th' ? cabinet.nameTh : cabinet.nameEn;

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
    if (!activePlayId || finishingRef.current) return;
    finishingRef.current = true;
    setBusy(true);
    try {
      const slotIndex = useClawStore.getState().caughtSlotIndex;
      const result = await finishClawPlay(activePlayId, slotIndex);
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
    if (resumedPlayRef.current === initialPlayId) return;
    resumedPlayRef.current = initialPlayId;
    const store = useClawStore.getState();
    if (!store.roundActive) beginRound();
  }, [beginRound, initialPlayId]);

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
    if (busy) return;
    if (gameState === GAME_STATE.DROPPING) {
      requestGrab();
      return;
    }
    if (gameState !== GAME_STATE.IDLE && gameState !== GAME_STATE.MOVING) return;
    if (pointsBalance < playCost) {
      setError(dict.errors.notEnoughPoints);
      return;
    }

    setBusy(true);
    setError('');
    try {
      const result = await startClawPlay(cabinet.id);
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
    dict.errors.notEnoughPoints,
    gameState,
    getErrorMessage,
    playCost,
    pointsBalance,
    requestGrab,
    syncCabinet,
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

  const canPlay =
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
          <Link href="/minigame/collection" className="btn btn-outline">
            {dict.minigame.collection}
          </Link>
        </div>
      </div>

      <div className="minigame-stage">
        <MinigameLoader />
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
              {busy ? dict.common.loading : actionLabel}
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
