export const DEFAULT_CABINET_BODY_COLOR = '#ff8fa3';
export const DEFAULT_CABINET_ACCENT_COLOR = '#ffd166';
export const DEFAULT_CABINET_PLAYFIELD_COLOR = '#ffc2d1';

export const CABINET_BODY_SWATCHES = [
  '#ff8fa3',
  '#ff6b6b',
  '#f4a261',
  '#e9c46a',
  '#2a9d8f',
  '#4dabf7',
  '#845ef7',
  '#f783ac',
  '#495057',
] as const;

export const CABINET_ACCENT_SWATCHES = [
  '#ffd166',
  '#ffffff',
  '#ffe066',
  '#ff922b',
  '#63e6be',
  '#74c0fc',
  '#d0bfff',
  '#faa2c1',
  '#212529',
] as const;

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export function normalizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!HEX_COLOR.test(trimmed)) return fallback;
  return trimmed.toLowerCase();
}

export function requireHexColor(value: unknown, label: string): string {
  if (typeof value !== 'string' || !HEX_COLOR.test(value.trim())) {
    throw new Error(`${label} must be a hex color like #ff8fa3`);
  }
  return value.trim().toLowerCase();
}

function channel(hex: string, start: number): number {
  return Number.parseInt(hex.slice(start, start + 2), 16);
}

function toHex(value: number): string {
  return Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0');
}

export function mixHex(hex: string, toward: string, amount: number): string {
  const from = normalizeHexColor(hex, DEFAULT_CABINET_BODY_COLOR);
  const target = normalizeHexColor(toward, '#ffffff');
  const mix = Math.max(0, Math.min(1, amount));
  const r = channel(from, 1) + (channel(target, 1) - channel(from, 1)) * mix;
  const g = channel(from, 3) + (channel(target, 3) - channel(from, 3)) * mix;
  const b = channel(from, 5) + (channel(target, 5) - channel(from, 5)) * mix;
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function playfieldColorFromBody(bodyColor: string): string {
  return mixHex(bodyColor, '#ffffff', 0.38);
}
