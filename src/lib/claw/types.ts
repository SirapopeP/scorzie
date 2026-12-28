import type { DollRarity } from './dolls';

export type ClawCabinetSlotState = {
  slotIndex: number;
  dollId: string;
  caught: boolean;
};

export type ClawCabinetState = {
  cycleId: string;
  resetAt: string;
  resetsAt: string;
  remainingCount: number;
  slots: ClawCabinetSlotState[];
};

export type CaughtDollResult = {
  dollId: string;
  nameEn: string;
  nameTh: string;
  rarity: DollRarity;
  color: string;
  isNew: boolean;
  ownedCount: number;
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
  nameEn: string;
  nameTh: string;
  rarity: DollRarity;
  color: string;
  metalness: number;
  roughness: number;
  emissive?: string;
  ownedCount: number;
  firstCaughtAt: string | null;
  lastCaughtAt: string | null;
};

export type DollCollectionSummary = {
  totalCaught: number;
  uniqueOwned: number;
  catalogSize: number;
  rareCount: number;
  superRareCount: number;
  dolls: DollCollectionEntry[];
};
