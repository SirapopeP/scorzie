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

export function SceneSunMoon({ uid, cx, cy }: { uid: string; cx: number; cy: number }) {
  return (
    <g className="scene-layer scene-layer-sun">
      <g className="scene-sun-rise">
        <circle className="scene-sun-glow" cx={cx} cy={cy} r="168" fill={`url(#${uid}-sun-glow)`} />
        <circle className="scene-sun-disc" cx={cx} cy={cy} r="74" />
        <g className="scene-moon">
          <circle className="scene-moon-disc" cx={cx} cy={cy} r="58" />
          <circle className="scene-moon-crater" cx={cx - 16} cy={cy - 10} r="8" />
          <circle className="scene-moon-crater" cx={cx + 14} cy={cy + 8} r="5.5" />
          <circle className="scene-moon-crater" cx={cx + 4} cy={cy - 20} r="4" />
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
