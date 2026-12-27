import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(scriptDir, '..');
const publicDir = resolve(rootDir, 'public');
const iconsDir = resolve(publicDir, 'icons');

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
  const face = `${idPrefix}-face`;
  const rim = `${idPrefix}-rim`;
  const highlight = `${idPrefix}-highlight`;
  const shadow = `${idPrefix}-shadow`;

  return `
    <defs>
      <radialGradient id="${face}" cx="34%" cy="28%" r="72%">
        <stop offset="0%" stop-color="#FFF6C8"/>
        <stop offset="28%" stop-color="#F3D36A"/>
        <stop offset="62%" stop-color="#D4A017"/>
        <stop offset="100%" stop-color="#8C5A0C"/>
      </radialGradient>
      <linearGradient id="${rim}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFF1B0"/>
        <stop offset="45%" stop-color="#C9921A"/>
        <stop offset="100%" stop-color="#7A4A08"/>
      </linearGradient>
      <radialGradient id="${highlight}" cx="32%" cy="26%" r="42%">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.55"/>
        <stop offset="55%" stop-color="#FFFFFF" stop-opacity="0.08"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
      <filter id="${shadow}" x="-20%" y="-20%" width="140%" height="150%">
        <feDropShadow dx="0" dy="${(10 * scale).toFixed(2)}" stdDeviation="${(8 * scale).toFixed(2)}" flood-color="#3A2206" flood-opacity="0.38"/>
      </filter>
    </defs>
    <g filter="url(#${shadow})">
      <ellipse cx="${cx}" cy="${cy + 7 * scale}" rx="${46 * scale}" ry="${10 * scale}" fill="#3A2206" opacity="0.22"/>
      <circle cx="${cx}" cy="${cy}" r="${48.5 * scale}" fill="url(#${rim})"/>
      <circle cx="${cx}" cy="${cy}" r="${43.5 * scale}" fill="url(#${face})"/>
      <circle cx="${cx}" cy="${cy}" r="${38.5 * scale}" fill="none" stroke="#F8E7A0" stroke-width="${1.6 * scale}" opacity="0.85"/>
      <circle cx="${cx}" cy="${cy}" r="${36.2 * scale}" fill="none" stroke="#9A6410" stroke-width="${1.1 * scale}" opacity="0.55"/>
      <polygon points="${starPoints(cx, cy + 1.4 * scale, 20.5 * scale, 8.4 * scale)}" fill="#7A4E0C" opacity="0.45"/>
      <polygon points="${starPoints(cx, cy, 20.5 * scale, 8.4 * scale)}" fill="#F6DE86" stroke="#B07A12" stroke-width="${1.1 * scale}" stroke-linejoin="round"/>
      <polygon points="${starPoints(cx - 1.4 * scale, cy - 1.6 * scale, 11.2 * scale, 4.6 * scale)}" fill="#FFF6C4" opacity="0.55"/>
      <circle cx="${cx}" cy="${cy}" r="${43.5 * scale}" fill="url(#${highlight})"/>
    </g>
  `;
}

function iconSvg({ size, coinRadius, idPrefix }) {
  const cx = size / 2;
  const cy = size / 2 + size * 0.012;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="KidRewards gold star coin">
  <defs>
    <linearGradient id="${idPrefix}-bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0C3F3C"/>
      <stop offset="46%" stop-color="#1A6B62"/>
      <stop offset="100%" stop-color="#8A4E12"/>
    </linearGradient>
    <radialGradient id="${idPrefix}-glow" cx="50%" cy="42%" r="52%">
      <stop offset="0%" stop-color="#F6DE86" stop-opacity="0.42"/>
      <stop offset="58%" stop-color="#D4A017" stop-opacity="0.12"/>
      <stop offset="100%" stop-color="#D4A017" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${idPrefix}-vignette" cx="50%" cy="50%" r="72%">
      <stop offset="62%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#041614" stop-opacity="0.28"/>
    </radialGradient>
  </defs>
  <rect width="${size}" height="${size}" fill="url(#${idPrefix}-bg)"/>
  <circle cx="${cx}" cy="${size * 0.44}" r="${size * 0.42}" fill="url(#${idPrefix}-glow)"/>
  ${coinMarkup({ cx, cy, radius: coinRadius, idPrefix: `${idPrefix}-coin` })}
  <rect width="${size}" height="${size}" fill="url(#${idPrefix}-vignette)"/>
</svg>`;
}

function encodeIco(pngBuffers) {
  const count = pngBuffers.length;
  const headerSize = 6 + count * 16;
  let offset = headerSize;
  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(count, 4);

  pngBuffers.forEach((png, index) => {
    const entry = 6 + index * 16;
    const width = png.readUInt32BE(16);
    const height = png.readUInt32BE(20);
    header.writeUInt8(width >= 256 ? 0 : width, entry);
    header.writeUInt8(height >= 256 ? 0 : height, entry + 1);
    header.writeUInt8(0, entry + 2);
    header.writeUInt8(0, entry + 3);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });

  return Buffer.concat([header, ...pngBuffers]);
}

async function renderPng(svg, size, { keepAlpha = false } = {}) {
  let pipeline = sharp(Buffer.from(svg), { density: 384 })
    .resize(size, size, { fit: 'fill', kernel: 'lanczos3' })
    .flatten({ background: '#0C3F3C' });

  if (keepAlpha) {
    pipeline = pipeline.ensureAlpha();
  }

  return pipeline.png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer();
}

async function assertOpaqueSquare(buffer, expectedSize, label) {
  const image = sharp(buffer);
  const meta = await image.metadata();
  if (meta.width !== expectedSize || meta.height !== expectedSize) {
    throw new Error(`${label} expected ${expectedSize}x${expectedSize}, got ${meta.width}x${meta.height}`);
  }
  if (meta.hasAlpha) {
    const { data, info } = await image.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const corners = [
      0,
      (info.width - 1) * info.channels,
      (info.height - 1) * info.width * info.channels,
      ((info.height * info.width) - 1) * info.channels,
    ];
    for (const index of corners) {
      if (data[index + 3] !== 255) {
        throw new Error(`${label} has a transparent corner`);
      }
    }
  }
}

mkdirSync(iconsDir, { recursive: true });

const standardSvg = iconSvg({ size: 512, coinRadius: 188, idPrefix: 'std' });
const maskableSvg = iconSvg({ size: 512, coinRadius: 148, idPrefix: 'mask' });
const faviconSvg = iconSvg({ size: 512, coinRadius: 196, idPrefix: 'fav' });

writeFileSync(resolve(publicDir, 'icon.svg'), standardSvg.replace('<?xml version="1.0" encoding="UTF-8"?>\n', ''));

const appleTouch = await renderPng(standardSvg, 180);
const icon192 = await renderPng(standardSvg, 192);
const icon512 = await renderPng(standardSvg, 512);
const maskable512 = await renderPng(maskableSvg, 512);
const favicon16 = await renderPng(faviconSvg, 16, { keepAlpha: true });
const favicon32 = await renderPng(faviconSvg, 32, { keepAlpha: true });
const favicon48 = await renderPng(faviconSvg, 48, { keepAlpha: true });

await assertOpaqueSquare(appleTouch, 180, 'apple-touch-icon');
await assertOpaqueSquare(icon192, 192, 'icon-192');
await assertOpaqueSquare(icon512, 512, 'icon-512');
await assertOpaqueSquare(maskable512, 512, 'icon-maskable-512');

writeFileSync(resolve(publicDir, 'apple-touch-icon.png'), appleTouch);
writeFileSync(resolve(iconsDir, 'icon-192.png'), icon192);
writeFileSync(resolve(iconsDir, 'icon-512.png'), icon512);
writeFileSync(resolve(iconsDir, 'icon-maskable-512.png'), maskable512);

const ico = encodeIco([favicon16, favicon32, favicon48]);
writeFileSync(resolve(publicDir, 'favicon.ico'), ico);
writeFileSync(resolve(rootDir, 'src/app/favicon.ico'), ico);

console.log('Generated KidRewards Gold Star Coin PWA icons.');
