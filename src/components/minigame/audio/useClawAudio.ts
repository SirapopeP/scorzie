'use client';

import { useEffect, useRef, useState } from 'react';
import { GAME_STATE, type GameState } from '../game/config';
import {
  playDropSound,
  playGrabSound,
  playLiftSound,
  playMissSound,
  playWinSound,
  readMutedPreference,
  setClawMoveSound,
  setClawMuted,
  startClawMusic,
  stopAllClawAudio,
  stopClawMusic,
  unlockClawAudio,
} from './clawAudio';

export function useClawAudio(gameState: GameState, roundActive: boolean, caught: boolean) {
  const [muted, setMuted] = useState(() => readMutedPreference());
  const previousState = useRef<GameState>(gameState);
  const previousRound = useRef(roundActive);
  const caughtRef = useRef(caught);

  useEffect(() => {
    caughtRef.current = caught;
  }, [caught]);

  useEffect(() => {
    setClawMuted(readMutedPreference());
    return () => {
      stopAllClawAudio();
    };
  }, []);

  useEffect(() => {
    setClawMoveSound(gameState === GAME_STATE.MOVING && !muted);
  }, [gameState, muted]);

  useEffect(() => {
    const previous = previousState.current;
    previousState.current = gameState;
    if (previous === gameState) return;
    if (gameState === GAME_STATE.DROPPING) playDropSound();
    if (gameState === GAME_STATE.GRABBING) playGrabSound();
    if (gameState === GAME_STATE.RETURNING) playLiftSound();
  }, [gameState]);

  useEffect(() => {
    if (roundActive && !previousRound.current) {
      startClawMusic();
    }
    if (!roundActive && previousRound.current) {
      stopClawMusic();
      if (caughtRef.current) playWinSound();
      else playMissSound();
    }
    previousRound.current = roundActive;
  }, [roundActive]);

  async function unlock() {
    await unlockClawAudio();
  }

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    setClawMuted(next);
    setClawMoveSound(gameState === GAME_STATE.MOVING && !next);
  }

  return { muted, toggleMute, unlock };
}
