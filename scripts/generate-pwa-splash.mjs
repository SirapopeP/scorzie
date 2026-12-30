import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(scriptDir, '..');
const splashDir = resolve(rootDir, 'public/splash');

const SPLASH_DEVICES = [
  { cssWidth: 440, cssHeight: 956, dpr: 3 },
  { cssWidth: 420, cssHeight: 912, dpr: 3 },
  { cssWidth: 402, cssHeight: 874, dpr: 3 },
  { cssWidth: 430, cssHeight: 932, dpr: 3 },
  { cssWidth: 393, cssHeight: 852, dpr: 3 },
  { cssWidth: 428, cssHeight: 926, dpr: 3 },
  { cssWidth: 390, cssHeight: 844, dpr: 3 },
  { cssWidth: 375, cssHeight: 812, dpr: 3 },
  { cssWidth: 360, cssHeight: 780, dpr: 3 },
  { cssWidth: 414, cssHeight: 896, dpr: 3 },
  { cssWidth: 414, cssHeight: 896, dpr: 2 },
  { cssWidth: 414, cssHeight: 736, dpr: 3 },
  { cssWidth: 375, cssHeight: 667, dpr: 2 },
  { cssWidth: 320, cssHeight: 568, dpr: 2 },
  { cssWidth: 1032, cssHeight: 1376, dpr: 2 },
  { cssWidth: 1024, cssHeight: 1366, dpr: 2 },
  { cssWidth: 834, cssHeight: 1210, dpr: 2 },
  { cssWidth: 834, cssHeight: 1194, dpr: 2 },
  { cssWidth: 820, cssHeight: 1180, dpr: 2 },
  { cssWidth: 834, cssHeight: 1112, dpr: 2 },
  { cssWidth: 810, cssHeight: 1080, dpr: 2 },
  { cssWidth: 744, cssHeight: 1133, dpr: 2 },
  { cssWidth: 768, cssHeight: 1024, dpr: 2 },
];

const SCHEMES = {
  light: {
    background: '#F3F8FC',
    title: '#1B2A36',
    subtitle: '#4A6070',
  },
  dark: {
    background: '#101820',
    title: '#F3F8FC',
    subtitle: '#B7C9D6',
  },
};

function starPoints(cx, cy, outer, inner) {
  const points = [];
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    points.push(`${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`);
  }
  return points.join(' ');
}

function coinMarkup({ cx, cy, radius, idPrefix }) {
  const scale = radius / 48.5;
  return `
    <defs>
      <radialGradient id="${idPrefix}-face" cx="34%" cy="28%" r="72%">
        <stop offset="0%" stop-color="#FFF6C8"/>
        <stop offset="28%" stop-color="#F3D36A"/>
        <stop offset="62%" stop-color="#D4A017"/>
        <stop offset="100%" stop-color="#8C5A0C"/>
      </radialGradient>
      <linearGradient id="${idPrefix}-rim" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFF1B0"/>
        <stop offset="45%" stop-color="#C9921A"/>
        <stop offset="100%" stop-color="#7A4A08"/>
      </linearGradient>
      <radialGradient id="${idPrefix}-highlight" cx="32%" cy="26%" r="42%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.55"/>
        <stop offset="55%" stop-color="#FFFFFF" stop-opacity="0.08"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
      <filter id="${idPrefix}-shadow" x="-20%" y="-20%" width="140%" height="150%">
        <feDropShadow dx="0" dy="${(10 * scale).toFixed(2)}" stdDeviation="${(8 * scale).toFixed(2)}" flood-color="#3A2206" flood-opacity="0.38"/>
      </filter>
    </defs>
    <g filter="url(#${idPrefix}-shadow)">
      <ellipse cx="${cx}" cy="${cy + 7 * scale}" rx="${46 * scale}" ry="${10 * scale}" fill="#3A2206" opacity="0.22"/>
      <circle cx="${cx}" cy="${cy}" r="${48.5 * scale}" fill="url(#${idPrefix}-rim)"/>
      <circle cx="${cx}" cy="${cy}" r="${43.5 * scale}" fill="url(#${idPrefix}-face)"/>
      <circle cx="${cx}" cy="${cy}" r="${38.5 * scale}" fill="none" stroke="#F8E7A0" stroke-width="${1.6 * scale}" opacity="0.85"/>
      <circle cx="${cx}" cy="${cy}" r="${36.2 * scale}" fill="none" stroke="#9A6410" stroke-width="${1.1 * scale}" opacity="0.55"/>
      <polygon points="${starPoints(cx, cy + 1.4 * scale, 20.5 * scale, 8.4 * scale)}" fill="#7A4E0C" opacity="0.45"/>
      <polygon points="${starPoints(cx, cy, 20.5 * scale, 8.4 * scale)}" fill="#F6DE86" stroke="#B07A12" stroke-width="${1.1 * scale}" stroke-linejoin="round"/>
      <polygon points="${starPoints(cx - 1.4 * scale, cy - 1.6 * scale, 11.2 * scale, 4.6 * scale)}" fill="#FFF6C4" opacity="0.55"/>
      <circle cx="${cx}" cy="${cy}" r="${43.5 * scale}" fill="url(#${idPrefix}-highlight)"/>
    </g>
  `;
}

function splashSvg({ width, height, scheme }) {
  const colors = SCHEMES[scheme];
  const coinRadius = Math.round(Math.min(width, height) * 0.16);
  const cx = width / 2;
  const cy = height * 0.42;
  const titleSize = Math.round(Math.min(width, height) * 0.055);
  const subtitleSize = Math.round(titleSize * 0.42);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="${colors.background}"/>
  ${coinMarkup({ cx, cy, radius: coinRadius, idPrefix: `splash-${scheme}-${width}x${height}` })}
  <text x="${cx}" y="${cy + coinRadius + titleSize * 1.35}" text-anchor="middle" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="${titleSize}" font-weight="700" fill="${colors.title}">KidRewards</text>
  <text x="${cx}" y="${cy + coinRadius + titleSize * 1.35 + subtitleSize * 1.8}" text-anchor="middle" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="${subtitleSize}" font-weight="500" fill="${colors.subtitle}">Points and coupons</text>
</svg>`;
}

async function renderSplash(width, height, scheme) {
  const svg = splashSvg({ width, height, scheme });
  const png = await sharp(Buffer.from(svg), { density: 72 })
    .resize(width, height, { fit: 'fill', kernel: 'lanczos3' })
    .flatten({ background: SCHEMES[scheme].background })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer();

  const meta = await sharp(png).metadata();
  if (meta.width !== width || meta.height !== height) {
    throw new Error(`Splash ${width}x${height} ${scheme} rendered as ${meta.width}x${meta.height}`);
  }
  return png;
}

mkdirSync(splashDir, { recursive: true });

let count = 0;
for (const device of SPLASH_DEVICES) {
  const width = device.cssWidth * device.dpr;
  const height = device.cssHeight * device.dpr;
  for (const scheme of ['light', 'dark']) {
    const png = await renderSplash(width, height, scheme);
    writeFileSync(resolve(splashDir, `${width}x${height}-${scheme}.png`), png);
    count += 1;
  }
}

console.log(`Generated ${count} KidRewards portrait splash images.`);
