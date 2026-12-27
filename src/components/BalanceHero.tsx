'use client';

import { useEffect, useRef, useState } from 'react';
import GoldStarCoin from './GoldStarCoin';
import { useI18n } from '@/components/I18nProvider';

const COUNT_DURATION_MS = 820;

function easeOutCubic(progress: number) {
  return 1 - (1 - progress) ** 3;
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function BalanceHero({ balance }: { balance: number }) {
  const { dict, t } = useI18n();
  const [displayValue, setDisplayValue] = useState(0);
  const [isPopping, setIsPopping] = useState(false);
  const displayRef = useRef(0);
  const hasAnimatedIn = useRef(false);
  const frameRef = useRef<number | null>(null);
  const popTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const from = hasAnimatedIn.current ? displayRef.current : 0;
    const to = balance;
    const isLiveChange = hasAnimatedIn.current && from !== to;
    hasAnimatedIn.current = true;

    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }

    if (prefersReducedMotion() || from === to) {
      displayRef.current = to;
      setDisplayValue(to);
      return;
    }

    if (isLiveChange) {
      setIsPopping(true);
      if (popTimeoutRef.current !== null) {
        window.clearTimeout(popTimeoutRef.current);
      }
      popTimeoutRef.current = window.setTimeout(() => {
        setIsPopping(false);
        popTimeoutRef.current = null;
      }, 420);
    }

    const startedAt = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / COUNT_DURATION_MS);
      const nextValue = Math.round(from + (to - from) * easeOutCubic(progress));
      displayRef.current = nextValue;
      setDisplayValue(nextValue);

      if (progress < 1) {
        frameRef.current = requestAnimationFrame(tick);
        return;
      }

      displayRef.current = to;
      setDisplayValue(to);
      frameRef.current = null;
    };

    frameRef.current = requestAnimationFrame(tick);

    return () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
  }, [balance]);

  useEffect(() => {
    return () => {
      if (popTimeoutRef.current !== null) {
        window.clearTimeout(popTimeoutRef.current);
      }
    };
  }, []);

  return (
    <section className="balance-hero animate-fade-in" aria-label={t(dict.dashboard.yourBalanceAria, { count: balance })}>
      <div className="balance-hero-copy">
        <p className="balance-hero-label">{dict.dashboard.yourBalance}</p>
        <div className={`balance-hero-amount${isPopping ? ' is-popping' : ''}`}>
          <span className="balance-hero-number">{displayValue}</span>
          <span className="balance-hero-unit">{dict.common.pts}</span>
        </div>
      </div>
      <GoldStarCoin />
    </section>
  );
}
