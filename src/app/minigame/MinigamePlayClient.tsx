'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { finishClawPlay, getClawCabinetState, startClawPlay } from '@/lib/claw-actions';
import { CLAW_PLAY_COST } from '@/lib/claw/constants';
import type { CaughtDollResult, ClawCabinetState } from '@/lib/claw/types';
import { GAME_STATE } from '@/components/minigame/game/config';
import { useClawStore } from '@/components/minigame/game/store';
import { useClawInput } from '@/components/minigame/input/useClawInput';
import MinigameLoader from '@/components/minigame/MinigameLoader';
import CatchCelebration from '@/components/minigame/CatchCelebration';
import { useI18n } from '@/components/I18nProvider';
import { useRefreshAfterMutation } from '@/components/useRefreshAfterMutation';

function formatCountdown(ms: number, hoursLabel: string, minutesLabel: string, soonLabel: string) {
  if (ms <= 0) return soonLabel;
  const totalMinutes = Math.max(1, Math.ceil(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `${minutes} ${minutesLabel}`;
  return `${hours} ${hoursLabel} ${minutes} ${minutesLabel}`;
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
  const refreshAfterMutation = useRefreshAfterMutation();
  const gameState = useClawStore((state) => state.gameState);
  const roundActive = useClawStore((state) => state.roundActive);
  const beginRound = useClawStore((state) => state.beginRound);
  const requestGrab = useClawStore((state) => state.requestGrab);
  const consumeCatch = useClawStore((state) => state.consumeCatch);
  const syncCabinet = useClawStore((state) => state.syncCabinet);

  const [cabinet, setCabinet] = useState(initialCabinet);
  const [pointsBalance, setPointsBalance] = useState(initialPoints);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [caught, setCaught] = useState<CaughtDollResult | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const finishingRef = useRef(false);
  const sawBusyRef = useRef(false);
  const playIdRef = useRef<string | null>(initialPlayId);
  const resumedPlayRef = useRef<string | null>(null);

  useEffect(() => {
    syncCabinet(cabinet);
  }, [cabinet, syncCabinet]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const refreshCabinet = useCallback(async () => {
    const next = await getClawCabinetState();
    setCabinet(next);
  }, []);

  useEffect(() => {
    const remaining = new Date(cabinet.resetsAt).getTime() - Date.now();
    const timeout = window.setTimeout(() => {
      void refreshCabinet();
    }, Math.max(0, remaining));
    return () => window.clearTimeout(timeout);
  }, [cabinet.resetsAt, refreshCabinet]);

  const finishRound = useCallback(async () => {
    const activePlayId = playIdRef.current;
    if (!activePlayId || finishingRef.current) return;
    finishingRef.current = true;
    setBusy(true);
    try {
      const slotIndex = consumeCatch();
      const result = await finishClawPlay(activePlayId, slotIndex);
      setCabinet(result.cabinet);
      setCaught(result.caught);
      playIdRef.current = null;
      refreshAfterMutation();
    } catch (err) {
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
    if (sawBusyRef.current) {
      void finishRound();
    }
  }, [finishRound, gameState, roundActive]);

  const handleAction = useCallback(async () => {
    if (busy) return;
    if (gameState === GAME_STATE.DROPPING) {
      requestGrab();
      return;
    }
    if (gameState !== GAME_STATE.IDLE && gameState !== GAME_STATE.MOVING) return;
    if (pointsBalance < CLAW_PLAY_COST) {
      setError(dict.errors.notEnoughPoints);
      return;
    }

    setBusy(true);
    setError('');
    try {
      const result = await startClawPlay();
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
    dict.errors.notEnoughPoints,
    gameState,
    getErrorMessage,
    pointsBalance,
    requestGrab,
    syncCabinet,
  ]);

  const { bindDirection } = useClawInput(() => {
    void handleAction();
  });

  const countdown = useMemo(() => {
    const remaining = new Date(cabinet.resetsAt).getTime() - now;
    return formatCountdown(
      remaining,
      dict.minigame.hoursShort,
      dict.minigame.minutesShort,
      dict.minigame.resetSoon,
    );
  }, [cabinet.resetsAt, dict.minigame.hoursShort, dict.minigame.minutesShort, dict.minigame.resetSoon, now]);

  const canPlay =
    !busy &&
    (gameState === GAME_STATE.IDLE || gameState === GAME_STATE.MOVING) &&
    pointsBalance >= CLAW_PLAY_COST;
  const canGrab = gameState === GAME_STATE.DROPPING;
  const actionLabel =
    gameState === GAME_STATE.DROPPING
      ? dict.minigame.grab
      : t(dict.minigame.playCost, { cost: CLAW_PLAY_COST });

  return (
    <div className="minigame-page">
      <div className="minigame-toolbar">
        <div>
          <h1>{dict.minigame.title}</h1>
          <p className="text-muted">{dict.minigame.subtitle}</p>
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
            <div className="minigame-chip">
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
