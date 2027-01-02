import type { DollCollider } from './collider';
import type { DollDefinition, DollRarity } from './dolls';
import type { DollFit } from './fit';

export type ClawCabinetSlotState = {
  slotIndex: number;
  dollId: string;
  caught: boolean;
  doll: DollDefinition;
};

export type ClawCollectionModel = {
  id: string;
  nameEn: string;
  nameTh: string;
  modelUrl: string;
  modelExt: 'fbx' | 'glb';
  builtin: boolean;
  collider: DollCollider;
  fit: DollFit;
};

export type ClawCabinetState = {
  id: string;
  nameEn: string;
  nameTh: string;
  playCost: number;
  isOpen: boolean;
  collection: ClawCollectionModel;
  cycleId: string;
  resetAt: string;
  resetsAt: string;
  remainingCount: number;
  slots: ClawCabinetSlotState[];
  bodyColor: string;
  accentColor: string;
};

export type ClawCabinetCard = {
  id: string;
  nameEn: string;
  nameTh: string;
  playCost: number;
  remainingCount: number;
  resetsAt: string;
  ownedUnique: number;
  catalogSize: number;
  collection: ClawCollectionModel;
  previewDoll: DollDefinition;
  bodyColor: string;
  accentColor: string;
  occupiedByName: string | null;
  occupiedByYou: boolean;
};

export type CaughtDollResult = {
  dollId: string;
  nameEn: string;
  nameTh: string;
  rarity: DollRarity;
  color: string;
  isNew: boolean;
  ownedCount: number;
  collection: ClawCollectionModel;
  doll: DollDefinition;
};

export type StartClawPlayResult = {
  playId: string;
  resumed: boolean;
  pointsBalance: number;
  cabinet: ClawCabinetState;
};

export type FinishClawPlayResult = {
  playId: string;
  caught: CaughtDollResult | null;
  cabinet: ClawCabinetState;
  cabinetReset: boolean;
};

export type DollCollectionEntry = {
  dollId: string;
  collectionId: string;
  nameEn: string;
  nameTh: string;
  rarity: DollRarity;
  color: string;
  metalness: number;
  roughness: number;
  emissive?: string;
  emissiveIntensity?: number;
  ownedCount: number;
  firstCaughtAt: string | null;
  lastCaughtAt: string | null;
  doll: DollDefinition;
};

export type DollCollectionGroup = {
  collection: ClawCollectionModel;
  uniqueOwned: number;
  catalogSize: number;
  dolls: DollCollectionEntry[];
};

export type DollCollectionSummary = {
  totalCaught: number;
  uniqueOwned: number;
  catalogSize: number;
  rareCount: number;
  superRareCount: number;
  dolls: DollCollectionEntry[];
  collections: DollCollectionGroup[];
};

export type AdminCollectionRow = {
  id: string;
  nameEn: string;
  nameTh: string;
  modelKind: string;
  modelExt: string | null;
  modelBytes: number;
  archived: boolean;
  catchCount: number;
  cabinetCount: number;
  variantCount: number;
  collection: ClawCollectionModel;
  previewDoll: DollDefinition;
  fit: DollFit;
};

export type AdminCabinetRow = {
  id: string;
  nameEn: string;
  nameTh: string;
  collectionId: string;
  collectionNameEn: string;
  collectionNameTh: string;
  playCost: number;
  isOpen: boolean;
  displayOrder: number;
  archived: boolean;
  remainingCount: number;
  playCount: number;
  catchCount: number;
  hasModel: boolean;
  bodyColor: string;
  accentColor: string;
  occupiedByName: string | null;
};
