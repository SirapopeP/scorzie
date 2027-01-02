import type { ReactNode } from 'react';

export const SCENE_VIEWBOX = '0 0 1440 900';

export function SceneSvg({
  uid,
  children,
}: {
  uid: string;
  children: ReactNode;
}) {
  return (
    <svg
      className="scene-svg"
      viewBox={SCENE_VIEWBOX}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop className="scene-stop-sky-top" offset="0%" />
          <stop className="scene-stop-sky-mid" offset="52%" />
          <stop className="scene-stop-sky-bottom" offset="100%" />
        </linearGradient>
        <radialGradient id={`${uid}-sun-glow`} cx="50%" cy="50%" r="50%">
          <stop className="scene-stop-glow-inner" offset="0%" />
          <stop className="scene-stop-glow-outer" offset="100%" />
        </radialGradient>
        <linearGradient id={`${uid}-water`} x1="0" y1="0" x2="0" y2="1">
          <stop className="scene-stop-water-top" offset="0%" />
          <stop className="scene-stop-water-bottom" offset="100%" />
        </linearGradient>
        <clipPath id={`${uid}-water-clip`}>
          <rect x="0" y="548" width="1440" height="352" />
        </clipPath>
      </defs>
      {children}
    </svg>
  );
}

export function SceneSky({ uid }: { uid: string }) {
  return <rect className="scene-sky-fill" width="1440" height="900" fill={`url(#${uid}-sky)`} />;
}

export function SceneStars() {
  const stars: Array<[number, number, number]> = [
    [90, 70, 1.6], [180, 120, 1.1], [260, 54, 1.8], [340, 96, 1.2],
    [430, 42, 1.4], [510, 110, 1], [620, 64, 1.7], [700, 38, 1.2],
    [790, 88, 1.5], [880, 50, 1.1], [960, 102, 1.8], [1040, 46, 1.3],
    [1130, 78, 1.6], [1220, 36, 1.2], [1310, 92, 1.5], [1380, 58, 1.1],
    [150, 168, 1], [480, 150, 1.3], [840, 142, 1.1], [1180, 160, 1.4],
    [300, 200, 0.9], [980, 188, 1], [1280, 176, 1.2], [60, 140, 1.1],
  ];

  return (
    <g className="scene-stars">
      {stars.map(([cx, cy, r], index) => (
        <circle key={index} className="scene-star" cx={cx} cy={cy} r={r} />
      ))}
    </g>
  );
}

export function SceneSunMoon({
  uid,
  cx,
  cy,
  sunR = 74,
  moonR = 58,
  glowR = 168,
}: {
  uid: string;
  cx: number;
  cy: number;
  sunR?: number;
  moonR?: number;
  glowR?: number;
}) {
  return (
    <g className="scene-layer scene-layer-sun">
      <g className="scene-sun-rise">
        <circle className="scene-sun-glow" cx={cx} cy={cy} r={glowR} fill={`url(#${uid}-sun-glow)`} />
        <circle className="scene-sun-disc" cx={cx} cy={cy} r={sunR} />
        <g className="scene-moon">
          <circle className="scene-moon-disc" cx={cx} cy={cy} r={moonR} />
          <circle className="scene-moon-crater" cx={cx - moonR * 0.28} cy={cy - moonR * 0.17} r={moonR * 0.14} />
          <circle className="scene-moon-crater" cx={cx + moonR * 0.24} cy={cy + moonR * 0.14} r={moonR * 0.1} />
          <circle className="scene-moon-crater" cx={cx + moonR * 0.07} cy={cy - moonR * 0.34} r={moonR * 0.07} />
        </g>
      </g>
    </g>
  );
}

export function SceneCloud({
  x,
  y,
  scale = 1,
  driftClass,
}: {
  x: number;
  y: number;
  scale?: number;
  driftClass: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <g className={driftClass}>
        <ellipse className="scene-cloud" cx="0" cy="10" rx="54" ry="18" />
        <ellipse className="scene-cloud" cx="28" cy="0" rx="32" ry="22" />
        <ellipse className="scene-cloud" cx="-26" cy="2" rx="28" ry="18" />
        <ellipse className="scene-cloud" cx="8" cy="-10" rx="22" ry="16" />
      </g>
    </g>
  );
}

export function SceneBird({
  x,
  y,
  scale = 1,
  flightClass,
}: {
  x: number;
  y: number;
  scale?: number;
  flightClass: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <g className={flightClass}>
        <path
          className="scene-bird"
          d="M0 6 C 6 0, 12 0, 16 6 C 20 0, 26 0, 32 6"
          fill="none"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </g>
    </g>
  );
}

export function PineTree({
  x,
  y,
  scale = 1,
  tone = 'near',
}: {
  x: number;
  y: number;
  scale?: number;
  tone?: 'far' | 'mid' | 'near';
}) {
  return (
    <g
      className={`scene-pine scene-pine-${tone}`}
      transform={`translate(${x} ${y}) scale(${scale})`}
    >
      <rect className="scene-pine-trunk" x="-3.2" y="-16" width="6.4" height="16" rx="1" />
      <polygon points="0,-86 -20,-46 20,-46" />
      <polygon points="0,-64 -26,-24 26,-24" />
      <polygon points="0,-40 -32,0 32,0" />
    </g>
  );
}

export function SceneWater({ uid, horizon = 548 }: { uid: string; horizon?: number }) {
  return (
    <g className="scene-layer scene-layer-water">
      <rect x="0" y={horizon} width="1440" height={900 - horizon} fill={`url(#${uid}-water)`} />
      <ellipse className="scene-shimmer scene-shimmer-a" cx="720" cy={horizon + 46} rx="210" ry="10" />
      <ellipse className="scene-shimmer scene-shimmer-b" cx="640" cy={horizon + 92} rx="150" ry="7" />
      <ellipse className="scene-shimmer scene-shimmer-c" cx="800" cy={horizon + 138} rx="180" ry="8" />
    </g>
  );
}

export function RoundTree({
  x,
  y,
  scale = 1,
  tone = 'near',
}: {
  x: number;
  y: number;
  scale?: number;
  tone?: 'far' | 'mid' | 'near';
}) {
  return (
    <g className={`scene-round-tree scene-pine-${tone}`} transform={`translate(${x} ${y}) scale(${scale})`}>
      <rect className="scene-pine-trunk" x="-3" y="-22" width="6" height="22" rx="1" />
      <circle cx="0" cy="-38" r="22" />
      <circle cx="-12" cy="-28" r="14" />
      <circle cx="13" cy="-30" r="15" />
    </g>
  );
}

export function CozyHouse({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g className="scene-house" transform={`translate(${x} ${y}) scale(${scale})`}>
      <rect className="scene-house-wall" x="-46" y="-52" width="92" height="52" rx="3" />
      <polygon className="scene-house-roof" points="-56,-50 0,-92 56,-50" />
      <rect className="scene-house-chimney" x="22" y="-86" width="12" height="28" rx="1" />
      <rect className="scene-house-door" x="-10" y="-28" width="20" height="28" rx="2" />
      <rect className="scene-house-window" x="-34" y="-38" width="16" height="14" rx="1.5" />
      <rect className="scene-house-window" x="18" y="-38" width="16" height="14" rx="1.5" />
      <g className="scene-smoke-anchor" transform="translate(28 -88)">
        <circle className="scene-smoke scene-smoke-a" cx="0" cy="0" r="6" />
        <circle className="scene-smoke scene-smoke-b" cx="4" cy="-8" r="8" />
        <circle className="scene-smoke scene-smoke-c" cx="-2" cy="-16" r="10" />
      </g>
    </g>
  );
}

export function Fence({ x, y, posts = 7 }: { x: number; y: number; posts?: number }) {
  return (
    <g className="scene-fence" transform={`translate(${x} ${y})`}>
      <rect x="0" y="-16" width={posts * 16} height="3" rx="1" />
      <rect x="0" y="-8" width={posts * 16} height="3" rx="1" />
      {Array.from({ length: posts }, (_, index) => (
        <rect key={index} x={index * 16} y="-22" width="3.5" height="22" rx="1" />
      ))}
    </g>
  );
}

export function FerrisWheel({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  const cabins = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <g className="scene-wheel" transform={`translate(${x} ${y}) scale(${scale})`}>
      <polygon className="scene-wheel-stand" points="-18,78 0,8 18,78" />
      <circle className="scene-wheel-rim" cx="0" cy="0" r="62" />
      <circle className="scene-wheel-hub" cx="0" cy="0" r="6" />
      {cabins.map((angle) => {
        const rad = (angle * Math.PI) / 180;
        const cx = Math.cos(rad) * 62;
        const cy = Math.sin(rad) * 62;
        return (
          <g key={angle}>
            <line className="scene-wheel-spoke" x1="0" y1="0" x2={cx} y2={cy} />
            <rect className="scene-wheel-cabin" x={cx - 6} y={cy - 5} width="12" height="10" rx="2" />
          </g>
        );
      })}
    </g>
  );
}

export function TwinkleStars() {
  const stars: Array<[number, number, number, string]> = [
    [120, 64, 1.7, 'scene-twinkle-a'],
    [240, 108, 1.2, 'scene-twinkle-b'],
    [380, 48, 1.9, 'scene-twinkle-c'],
    [520, 92, 1.3, 'scene-twinkle-a'],
    [680, 40, 1.6, 'scene-twinkle-b'],
    [820, 78, 1.4, 'scene-twinkle-c'],
    [980, 52, 1.8, 'scene-twinkle-a'],
    [1120, 96, 1.2, 'scene-twinkle-b'],
    [1280, 44, 1.7, 'scene-twinkle-c'],
    [180, 168, 1.1, 'scene-twinkle-b'],
    [740, 150, 1.3, 'scene-twinkle-a'],
    [1040, 176, 1.2, 'scene-twinkle-c'],
    [1360, 132, 1.4, 'scene-twinkle-b'],
    [60, 120, 1.1, 'scene-twinkle-c'],
  ];

  return (
    <g className="scene-stars scene-stars-always">
      {stars.map(([cx, cy, r, twinkle], index) => (
        <circle key={index} className={`scene-star ${twinkle}`} cx={cx} cy={cy} r={r} />
      ))}
    </g>
  );
}
