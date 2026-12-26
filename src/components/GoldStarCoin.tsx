'use client';

import { useId } from 'react';

const RIM_SLICES = 14;
const COIN_THICKNESS_PX = 8;

function starPoints(cx: number, cy: number, outer: number, inner: number) {
  const points: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    points.push(`${cx + radius * Math.cos(angle)},${cy + radius * Math.sin(angle)}`);
  }
  return points.join(' ');
}

function CoinFace({
  side,
  gradientId,
  rimId,
}: {
  side: 'front' | 'back';
  gradientId: string;
  rimId: string;
}) {
  return (
    <div className={`gold-coin-face gold-coin-face-${side}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <defs>
          <radialGradient id={gradientId} cx="34%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#FFF6C8" />
            <stop offset="28%" stopColor="#F3D36A" />
            <stop offset="62%" stopColor="#D4A017" />
            <stop offset="100%" stopColor="#8C5A0C" />
          </radialGradient>
          <linearGradient id={rimId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFF1B0" />
            <stop offset="45%" stopColor="#C9921A" />
            <stop offset="100%" stopColor="#7A4A08" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r="48.5" fill={`url(#${rimId})`} />
        <circle cx="50" cy="50" r="43.5" fill={`url(#${gradientId})`} />
        <circle cx="50" cy="50" r="38.5" fill="none" stroke="#F8E7A0" strokeWidth="1.6" opacity="0.85" />
        <circle cx="50" cy="50" r="36.2" fill="none" stroke="#9A6410" strokeWidth="1.1" opacity="0.55" />
        <polygon
          points={starPoints(50, 51.4, 20.5, 8.4)}
          fill="#7A4E0C"
          opacity="0.45"
        />
        <polygon
          points={starPoints(50, 50, 20.5, 8.4)}
          fill="#F6DE86"
          stroke="#B07A12"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <polygon
          points={starPoints(48.6, 48.4, 11.2, 4.6)}
          fill="#FFF6C4"
          opacity="0.55"
        />
      </svg>
      <span className="gold-coin-sheen" />
    </div>
  );
}

export default function GoldStarCoin() {
  const reactId = useId().replace(/:/g, '');
  const frontGradientId = `coin-face-front-${reactId}`;
  const backGradientId = `coin-face-back-${reactId}`;
  const frontRimId = `coin-rim-front-${reactId}`;
  const backRimId = `coin-rim-back-${reactId}`;
  const halfThickness = COIN_THICKNESS_PX / 2;

  return (
    <div className="gold-coin-scene" aria-hidden="true">
      <span className="gold-coin-glow" />
      <span className="gold-sparkle gold-sparkle-a" />
      <span className="gold-sparkle gold-sparkle-b" />
      <span className="gold-sparkle gold-sparkle-c" />
      <span className="gold-sparkle gold-sparkle-d" />
      <span className="gold-sparkle gold-sparkle-e" />
      <div className="gold-coin">
        {Array.from({ length: RIM_SLICES }, (_, index) => {
          const z = -halfThickness + (index * COIN_THICKNESS_PX) / (RIM_SLICES - 1);
          return (
            <span
              key={index}
              className="gold-coin-rim"
              style={{ transform: `translateZ(${z}px)` }}
            />
          );
        })}
        <CoinFace side="front" gradientId={frontGradientId} rimId={frontRimId} />
        <CoinFace side="back" gradientId={backGradientId} rimId={backRimId} />
      </div>
    </div>
  );
}
