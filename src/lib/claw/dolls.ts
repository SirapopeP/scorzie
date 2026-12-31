export const DOLL_RARITIES = ['COMMON', 'RARE', 'SUPER_RARE'] as const;

export type DollRarity = (typeof DOLL_RARITIES)[number];

export type DollDefinition = {
  id: string;
  nameEn: string;
  nameTh: string;
  rarity: DollRarity;
  spawnWeight: number;
  color: string;
  metalness: number;
  roughness: number;
  emissive?: string;
  emissiveIntensity?: number;
};

export const DOLL_CATALOG: readonly DollDefinition[] = [
  {
    id: 'strawberry-pink',
    nameEn: 'Strawberry Pink',
    nameTh: 'ชมพูสตรอว์เบอร์รี',
    rarity: 'COMMON',
    spawnWeight: 18,
    color: '#ffb3c6',
    metalness: 0.05,
    roughness: 0.72,
  },
  {
    id: 'sky-blue',
    nameEn: 'Sky Blue',
    nameTh: 'ฟ้าท้องฟ้า',
    rarity: 'COMMON',
    spawnWeight: 18,
    color: '#a1c4fd',
    metalness: 0.05,
    roughness: 0.72,
  },
  {
    id: 'peach',
    nameEn: 'Peach',
    nameTh: 'พีช',
    rarity: 'COMMON',
    spawnWeight: 18,
    color: '#fdc4b6',
    metalness: 0.05,
    roughness: 0.72,
  },
  {
    id: 'mint-green',
    nameEn: 'Mint Green',
    nameTh: 'เขียวมินต์',
    rarity: 'COMMON',
    spawnWeight: 18,
    color: '#b8f2d0',
    metalness: 0.05,
    roughness: 0.72,
  },
  {
    id: 'lavender',
    nameEn: 'Lavender',
    nameTh: 'ลาเวนเดอร์',
    rarity: 'COMMON',
    spawnWeight: 18,
    color: '#d7c4f3',
    metalness: 0.05,
    roughness: 0.72,
  },
  {
    id: 'midnight-galaxy',
    nameEn: 'Midnight Galaxy',
    nameTh: 'กาแล็กซีเที่ยงคืน',
    rarity: 'RARE',
    spawnWeight: 5,
    color: '#2b1b6b',
    metalness: 0.35,
    roughness: 0.28,
    emissive: '#6d4dff',
    emissiveIntensity: 0.22,
  },
  {
    id: 'emerald-crystal',
    nameEn: 'Emerald Crystal',
    nameTh: 'คริสตัลมรกต',
    rarity: 'RARE',
    spawnWeight: 5,
    color: '#1fbf8a',
    metalness: 0.55,
    roughness: 0.18,
    emissive: '#7dffd2',
    emissiveIntensity: 0.12,
  },
  {
    id: 'rose-gold',
    nameEn: 'Rose Gold',
    nameTh: 'โรสโกลด์',
    rarity: 'RARE',
    spawnWeight: 4,
    color: '#e0a090',
    metalness: 0.82,
    roughness: 0.22,
  },
  {
    id: 'golden-star',
    nameEn: 'Golden Star Bear',
    nameTh: 'หมีดาวทอง',
    rarity: 'SUPER_RARE',
    spawnWeight: 1.4,
    color: '#f5c542',
    metalness: 0.92,
    roughness: 0.16,
    emissive: '#ffe08a',
    emissiveIntensity: 0.38,
  },
  {
    id: 'aurora-prism',
    nameEn: 'Aurora Prism',
    nameTh: 'ปริซึมออโรรา',
    rarity: 'SUPER_RARE',
    spawnWeight: 1,
    color: '#9ef0ff',
    metalness: 0.7,
    roughness: 0.12,
    emissive: '#ff8af0',
    emissiveIntensity: 0.42,
  },
] as const;

export const DOLL_VARIANT_TEMPLATES: readonly DollDefinition[] = DOLL_CATALOG;

const DOLL_BY_ID = new Map(DOLL_CATALOG.map((doll) => [doll.id, doll]));

export function getDollById(dollId: string): DollDefinition | null {
  return DOLL_BY_ID.get(dollId) ?? null;
}

export function requireDollById(dollId: string): DollDefinition {
  const doll = getDollById(dollId);
  if (!doll) {
    throw new Error('Unknown doll');
  }
  return doll;
}

export function dollDisplayName(doll: DollDefinition, locale: 'th' | 'en'): string {
  return locale === 'th' ? doll.nameTh : doll.nameEn;
}

export function totalSpawnWeight(): number {
  return DOLL_CATALOG.reduce((sum, doll) => sum + doll.spawnWeight, 0);
}

export function rollDollId(random: () => number = Math.random): string {
  const total = totalSpawnWeight();
  let ticket = random() * total;
  for (const doll of DOLL_CATALOG) {
    ticket -= doll.spawnWeight;
    if (ticket < 0) return doll.id;
  }
  return DOLL_CATALOG[DOLL_CATALOG.length - 1]!.id;
}

export function rollDollIdFromCatalog(
  catalog: readonly DollDefinition[],
  random: () => number = Math.random,
): string {
  if (catalog.length === 0) {
    throw new Error('Collection has no doll variants');
  }
  const total = catalog.reduce((sum, doll) => sum + doll.spawnWeight, 0);
  let ticket = random() * total;
  for (const doll of catalog) {
    ticket -= doll.spawnWeight;
    if (ticket < 0) return doll.id;
  }
  return catalog[catalog.length - 1]!.id;
}

export function rollCabinetDollIds(
  count: number,
  random: () => number = Math.random,
  catalog: readonly DollDefinition[] = DOLL_CATALOG,
): string[] {
  return Array.from({ length: count }, () => rollDollIdFromCatalog(catalog, random));
}

export function variantIdForCollection(
  collectionId: string,
  variantKey: string,
  keepLegacyIds: boolean,
): string {
  return keepLegacyIds ? variantKey : `${collectionId}__${variantKey}`;
}

export function generateCollectionVariants(
  collectionId: string,
  options: { keepLegacyIds?: boolean } = {},
): DollDefinition[] {
  const keepLegacyIds = options.keepLegacyIds === true;
  return DOLL_VARIANT_TEMPLATES.map((template) => ({
    ...template,
    id: variantIdForCollection(collectionId, template.id, keepLegacyIds),
  }));
}

export function toDollDefinition(variant: {
  id: string;
  nameEn: string;
  nameTh: string;
  rarity: string;
  spawnWeight: number;
  color: string;
  metalness: number;
  roughness: number;
  emissive: string | null;
  emissiveIntensity: number | null;
}): DollDefinition {
  const rarity = DOLL_RARITIES.includes(variant.rarity as DollRarity)
    ? (variant.rarity as DollRarity)
    : 'COMMON';
  return {
    id: variant.id,
    nameEn: variant.nameEn,
    nameTh: variant.nameTh,
    rarity,
    spawnWeight: variant.spawnWeight,
    color: variant.color,
    metalness: variant.metalness,
    roughness: variant.roughness,
    emissive: variant.emissive ?? undefined,
    emissiveIntensity: variant.emissiveIntensity ?? undefined,
  };
}
