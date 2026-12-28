export const AVATAR_BACKGROUNDS = [
  'peach',
  'mint',
  'sky',
  'lavender',
  'lemon',
  'rose',
  'coral',
  'teal',
  'grape',
  'sand',
] as const;

export const AVATAR_SKINS = ['porcelain', 'fair', 'light', 'tan', 'deep', 'rich'] as const;

export const AVATAR_EXPRESSIONS = ['happy', 'smile', 'wink', 'star', 'cool', 'cheeky'] as const;

export const AVATAR_HAIR_STYLES = [
  'short',
  'curly',
  'bob',
  'spiky',
  'ponytail',
  'bun',
  'parted',
  'none',
] as const;

export const AVATAR_HAIR_COLORS = [
  'black',
  'brown',
  'auburn',
  'blonde',
  'red',
  'pink',
  'blue',
  'silver',
] as const;

export const AVATAR_ACCESSORIES = [
  'none',
  'glasses',
  'sunglasses',
  'crown',
  'bow',
  'headphones',
  'cap',
] as const;

export const AVATAR_SHIRTS = [
  'coral',
  'teal',
  'gold',
  'lavender',
  'sky',
  'rose',
  'navy',
  'lime',
] as const;

export type AvatarBackground = (typeof AVATAR_BACKGROUNDS)[number];
export type AvatarSkin = (typeof AVATAR_SKINS)[number];
export type AvatarExpression = (typeof AVATAR_EXPRESSIONS)[number];
export type AvatarHairStyle = (typeof AVATAR_HAIR_STYLES)[number];
export type AvatarHairColor = (typeof AVATAR_HAIR_COLORS)[number];
export type AvatarAccessory = (typeof AVATAR_ACCESSORIES)[number];
export type AvatarShirt = (typeof AVATAR_SHIRTS)[number];

export type AvatarConfig = {
  background: AvatarBackground;
  skin: AvatarSkin;
  expression: AvatarExpression;
  hair: AvatarHairStyle;
  hairColor: AvatarHairColor;
  accessory: AvatarAccessory;
  shirt: AvatarShirt;
};

export const AVATAR_CONFIG_KEYS = [
  'background',
  'skin',
  'expression',
  'hair',
  'hairColor',
  'accessory',
  'shirt',
] as const;

export const DEFAULT_AVATAR_CONFIG: AvatarConfig = {
  background: 'sky',
  skin: 'fair',
  expression: 'happy',
  hair: 'short',
  hairColor: 'brown',
  accessory: 'none',
  shirt: 'teal',
};

export const AVATAR_BACKGROUND_COLORS: Record<AvatarBackground, string> = {
  peach: '#FFD4C2',
  mint: '#C8F0DC',
  sky: '#C5E4FA',
  lavender: '#E0D4FA',
  lemon: '#FBE7A1',
  rose: '#F8C9DC',
  coral: '#FFC2B3',
  teal: '#B7E6E1',
  grape: '#D4C4F5',
  sand: '#F0E0C8',
};

export const AVATAR_SKIN_COLORS: Record<AvatarSkin, string> = {
  porcelain: '#FFE4D4',
  fair: '#F6CDB0',
  light: '#E8B48A',
  tan: '#C98A5A',
  deep: '#8D5524',
  rich: '#5C3317',
};

export const AVATAR_HAIR_COLOR_VALUES: Record<AvatarHairColor, string> = {
  black: '#2B2B2B',
  brown: '#6B3F24',
  auburn: '#8E3B2A',
  blonde: '#E2C16B',
  red: '#C4452D',
  pink: '#E56BA8',
  blue: '#3D6FD8',
  silver: '#C5CDD6',
};

export const AVATAR_SHIRT_COLORS: Record<AvatarShirt, string> = {
  coral: '#F07167',
  teal: '#2A9D8F',
  gold: '#E9B949',
  lavender: '#9B7EDE',
  sky: '#4C9BE8',
  rose: '#E56B8A',
  navy: '#2C4A7C',
  lime: '#7CB342',
};

const ALLOWED_VALUES = {
  background: AVATAR_BACKGROUNDS,
  skin: AVATAR_SKINS,
  expression: AVATAR_EXPRESSIONS,
  hair: AVATAR_HAIR_STYLES,
  hairColor: AVATAR_HAIR_COLORS,
  accessory: AVATAR_ACCESSORIES,
  shirt: AVATAR_SHIRTS,
} as const;

function isAllowed<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value);
}

function hashSeed(seed: string): number {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function pickFrom<T>(items: readonly T[], hash: number, shift: number): T {
  return items[(hash >>> shift) % items.length] as T;
}

export function defaultAvatarConfig(seed?: string | null): AvatarConfig {
  if (!seed) {
    return { ...DEFAULT_AVATAR_CONFIG };
  }

  const hash = hashSeed(seed);
  return {
    background: pickFrom(AVATAR_BACKGROUNDS, hash, 0),
    skin: pickFrom(AVATAR_SKINS, hash, 3),
    expression: pickFrom(AVATAR_EXPRESSIONS, hash, 6),
    hair: pickFrom(AVATAR_HAIR_STYLES, hash, 9),
    hairColor: pickFrom(AVATAR_HAIR_COLORS, hash, 12),
    accessory: pickFrom(AVATAR_ACCESSORIES, hash, 15),
    shirt: pickFrom(AVATAR_SHIRTS, hash, 18),
  };
}

export function serializeAvatarConfig(config: AvatarConfig): string {
  return JSON.stringify({
    background: config.background,
    skin: config.skin,
    expression: config.expression,
    hair: config.hair,
    hairColor: config.hairColor,
    accessory: config.accessory,
    shirt: config.shirt,
  });
}

export function parseAvatarConfig(value: unknown): AvatarConfig {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error('Invalid avatar configuration');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error('Invalid avatar configuration');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid avatar configuration');
  }

  const record = parsed as Record<string, unknown>;
  const keys = Object.keys(record);
  if (
    keys.length !== AVATAR_CONFIG_KEYS.length ||
    AVATAR_CONFIG_KEYS.some((key) => !(key in record))
  ) {
    throw new Error('Invalid avatar configuration');
  }

  const config = {} as AvatarConfig;
  for (const key of AVATAR_CONFIG_KEYS) {
    const allowed = ALLOWED_VALUES[key];
    const fieldValue = record[key];
    if (!isAllowed(fieldValue, allowed)) {
      throw new Error('Invalid avatar configuration');
    }
    config[key] = fieldValue as never;
  }

  return config;
}

export function resolveAvatarConfig(
  value: string | null | undefined,
  seed?: string | null,
): AvatarConfig {
  if (!value) {
    return defaultAvatarConfig(seed);
  }

  try {
    return parseAvatarConfig(value);
  } catch {
    return defaultAvatarConfig(seed);
  }
}

export function randomAvatarConfig(random: () => number = Math.random): AvatarConfig {
  const pick = <T,>(items: readonly T[]) => items[Math.floor(random() * items.length)] as T;
  return {
    background: pick(AVATAR_BACKGROUNDS),
    skin: pick(AVATAR_SKINS),
    expression: pick(AVATAR_EXPRESSIONS),
    hair: pick(AVATAR_HAIR_STYLES),
    hairColor: pick(AVATAR_HAIR_COLORS),
    accessory: pick(AVATAR_ACCESSORIES),
    shirt: pick(AVATAR_SHIRTS),
  };
}
