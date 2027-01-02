'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import {
  resolveSceneForPath,
  SCENE_CROSSFADE_MS,
  type SceneId,
  type SceneSelection,
} from '@/lib/scene';
import CouponsScene from './CouponsScene';
import FamilyScene from './FamilyScene';
import HomeScene from './HomeScene';
import MinigameScene from './MinigameScene';
import MissionsScene from './MissionsScene';

const SCENE_VIEWS: Record<SceneId, (props: { uid: string }) => ReactNode> = {
  home: HomeScene,
  missions: MissionsScene,
  coupons: CouponsScene,
  family: FamilyScene,
  minigame: MinigameScene,
};

function applySceneAttributes(selection: SceneSelection) {
  const root = document.documentElement;
  root.setAttribute('data-scene', selection);
  root.setAttribute('data-has-scene', selection === 'none' ? 'false' : 'true');
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function SceneBackground({
  scene,
}: {
  scene?: SceneSelection;
}) {
  const pathname = usePathname();
  const resolved = scene ?? resolveSceneForPath(pathname);
  const reactId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<SceneSelection>(resolved);
  const [outgoing, setOutgoing] = useState<SceneSelection | null>(null);

  if (resolved !== active) {
    const reduceMotion = typeof window !== 'undefined' && prefersReducedMotion();
    setOutgoing(reduceMotion ? null : active);
    setActive(resolved);
  }

  useEffect(() => {
    applySceneAttributes(resolved);
  }, [resolved]);

  useEffect(() => {
    if (outgoing === null) return;
    const timeoutId = window.setTimeout(() => setOutgoing(null), SCENE_CROSSFADE_MS);
    return () => window.clearTimeout(timeoutId);
  }, [outgoing, active]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const syncPaused = () => {
      root.classList.toggle('is-paused', document.hidden);
    };
    syncPaused();
    document.addEventListener('visibilitychange', syncPaused);

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;

    const applyParallax = () => {
      frame = 0;
      if (motionQuery.matches || document.hidden) {
        root.style.setProperty('--scene-parallax', '0');
        return;
      }
      const offset = Math.min(window.scrollY, 420);
      root.style.setProperty('--scene-parallax', String(offset));
    };

    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(applyParallax);
    };

    applyParallax();
    window.addEventListener('scroll', onScroll, { passive: true });
    motionQuery.addEventListener('change', applyParallax);

    return () => {
      document.removeEventListener('visibilitychange', syncPaused);
      window.removeEventListener('scroll', onScroll);
      motionQuery.removeEventListener('change', applyParallax);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  if (active === 'none' && outgoing === null) {
    return null;
  }

  return (
    <div
      ref={rootRef}
      className="scene-background"
      aria-hidden="true"
      data-active-scene={active}
    >
      {outgoing && outgoing !== 'none' ? (
        <SceneStage
          key={`out-${outgoing}`}
          scene={outgoing}
          uid={`${reactId}-out`}
          state="exit"
        />
      ) : null}
      {active !== 'none' ? (
        <SceneStage
          key={`in-${active}`}
          scene={active}
          uid={`${reactId}-in`}
          state={outgoing ? 'enter' : 'idle'}
        />
      ) : null}
      <div className="scene-scrim" />
      <div className="scene-grain" />
    </div>
  );
}

function SceneStage({
  scene,
  uid,
  state,
}: {
  scene: SceneId;
  uid: string;
  state: 'idle' | 'enter' | 'exit';
}) {
  const View = SCENE_VIEWS[scene];
  return (
    <div className={`scene-stage is-${state}`} data-scene-art={scene}>
      <View uid={uid} />
    </div>
  );
}
