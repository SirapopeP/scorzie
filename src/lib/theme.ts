export const THEME_IDS = [
  'mint-matcha',
  'sky-cloud',
  'warm-peach',
  'lavender-berry',
  'ocean-teal',
  'sunny-marigold',
] as const;

export const COLOR_MODES = ['LIGHT', 'DARK', 'SYSTEM'] as const;

export type ThemeId = (typeof THEME_IDS)[number];
export type ColorMode = (typeof COLOR_MODES)[number];

export const DEFAULT_THEME: ThemeId = 'sky-cloud';
export const DEFAULT_COLOR_MODE: ColorMode = 'SYSTEM';

export const THEME_STORAGE_KEY = 'kidrewards-theme';
export const COLOR_MODE_STORAGE_KEY = 'kidrewards-color-mode';

export const THEME_OPTIONS: { id: ThemeId; label: string; swatch: string; accent: string }[] = [
  { id: 'mint-matcha', label: 'Mint Matcha', swatch: '#2F6F5E', accent: '#96601C' },
  { id: 'sky-cloud', label: 'Sky Cloud', swatch: '#2B7BB9', accent: '#B85A32' },
  { id: 'warm-peach', label: 'Warm Peach', swatch: '#A34E38', accent: '#946C08' },
  { id: 'lavender-berry', label: 'Lavender Berry', swatch: '#6E63B6', accent: '#B84E6C' },
  { id: 'ocean-teal', label: 'Ocean Teal', swatch: '#1F7A78', accent: '#8F6A18' },
  { id: 'sunny-marigold', label: 'Sunny Marigold', swatch: '#3D4A7A', accent: '#8A6A10' },
];

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && THEME_IDS.includes(value as ThemeId);
}

export function isColorMode(value: unknown): value is ColorMode {
  return typeof value === 'string' && COLOR_MODES.includes(value as ColorMode);
}

export function resolveColorMode(mode: ColorMode, prefersDark: boolean): 'light' | 'dark' {
  if (mode === 'SYSTEM') return prefersDark ? 'dark' : 'light';
  return mode === 'DARK' ? 'dark' : 'light';
}
