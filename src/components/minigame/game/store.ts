import { create } from 'zustand';
import { TOY_LAYOUT } from '@/lib/claw/constants';
import type { DollDefinition } from '@/lib/claw/dolls';
import { DEFAULT_CABINET_ACCENT_COLOR, DEFAULT_CABINET_BODY_COLOR } from '@/lib/claw/theme';
import type { ClawCabinetState, ClawCollectionModel } from '@/lib/claw/types';
import { getClawPose } from './clawPose';
import { GAME_STATE, type GameState } from './config';

export type SceneToy = {
  id: number;
  dollId: string;
  position: [number, number, number];
  rotation: [number, number, number];
  doll: DollDefinition;
};

export type CabinetTheme = {
  bodyColor: string;
  accentColor: string;
};

type ClawGameStore = {
  gameState: GameState;
  clawPosition: { x: number; z: number };
  clawDirection: { x: number; z: number };
  toys: SceneToy[];
  collection: ClawCollectionModel | null;
  cabinetTheme: CabinetTheme;
  caughtSlotIndex: number | null;
  roundActive: boolean;
  setGameState: (gameState: GameState) => void;
  setClawPosition: (x: number, z: number) => void;
  setClawDirection: (x: number, z: number) => void;
  syncCabinet: (cabinet: ClawCabinetState) => void;
  beginRound: () => void;
  requestGrab: () => void;
  markCaught: (slotIndex: number) => void;
  consumeCatch: () => number | null;
  resetSession: () => void;
};

const DEFAULT_THEME: CabinetTheme = {
  bodyColor: DEFAULT_CABINET_BODY_COLOR,
  accentColor: DEFAULT_CABINET_ACCENT_COLOR,
};

function spawnYaw(slotIndex: number): number {
  const wobble = ((slotIndex * 47) % 21) - 10;
  return (wobble * Math.PI) / 180;
}

function toysFromCabinet(cabinet: ClawCabinetState): SceneToy[] {
  return cabinet.slots
    .filter((slot) => !slot.caught)
    .flatMap((slot) => {
      const layout = TOY_LAYOUT[slot.slotIndex];
      if (!slot.doll || !layout) return [];
      return [
        {
          id: slot.slotIndex,
          dollId: slot.dollId,
          position: [layout[0], layout[1], layout[2]],
          rotation: [0, spawnYaw(slot.slotIndex), 0] as [number, number, number],
          doll: slot.doll,
        },
      ];
    });
}

type ClawStoreGlobal = {
  kidrewardsClawStore?: ReturnType<typeof createClawStore>;
};

function createClawStore() {
  return create<ClawGameStore>((set, get) => ({
  gameState: GAME_STATE.IDLE,
  clawPosition: { x: 0, z: 0 },
  clawDirection: { x: 0, z: 0 },
  toys: [],
  collection: null,
  cabinetTheme: DEFAULT_THEME,
  caughtSlotIndex: null,
  roundActive: false,

  setGameState: (gameState) => set({ gameState }),

  setClawPosition: (x, z) => set({ clawPosition: { x, z } }),

  setClawDirection: (x, z) =>
    set((state) => {
      const held = x !== 0 || z !== 0;
      const sameDirection = state.clawDirection.x === x && state.clawDirection.z === z;

      if (sameDirection) {
        if (held && state.gameState === GAME_STATE.IDLE) return { gameState: GAME_STATE.MOVING };
        return state;
      }

      const clawDirection = { x, z };
      if (held && state.gameState === GAME_STATE.IDLE) {
        return { clawDirection, gameState: GAME_STATE.MOVING };
      }
      if (!held && state.gameState === GAME_STATE.MOVING) {
        return {
          clawDirection,
          gameState: GAME_STATE.IDLE,
          clawPosition: getClawPose(),
        };
      }
      return { clawDirection };
    }),

  syncCabinet: (cabinet) =>
    set((state) => {
      const cabinetTheme = {
        bodyColor: cabinet.bodyColor || DEFAULT_CABINET_BODY_COLOR,
        accentColor: cabinet.accentColor || DEFAULT_CABINET_ACCENT_COLOR,
      };
      if (state.roundActive) return { cabinetTheme, collection: cabinet.collection };
      return { toys: toysFromCabinet(cabinet), collection: cabinet.collection, cabinetTheme };
    }),

  beginRound: () =>
    set((state) => {
      if (state.gameState !== GAME_STATE.IDLE && state.gameState !== GAME_STATE.MOVING) return state;
      return {
        gameState: GAME_STATE.DROPPING,
        roundActive: true,
        caughtSlotIndex: null,
      };
    }),

  requestGrab: () =>
    set((state) => {
      if (state.gameState !== GAME_STATE.DROPPING) return state;
      return { gameState: GAME_STATE.GRABBING };
    }),

  markCaught: (slotIndex) =>
    set((state) => {
      if (!state.roundActive) return state;
      if (state.caughtSlotIndex != null) return state;
      if (!state.toys.some((toy) => toy.id === slotIndex)) return state;
      return {
        caughtSlotIndex: slotIndex,
        toys: state.toys.filter((toy) => toy.id !== slotIndex),
      };
    }),

  consumeCatch: () => {
    const caughtSlotIndex = get().caughtSlotIndex;
    set({ roundActive: false, caughtSlotIndex: null });
    return caughtSlotIndex;
  },

  resetSession: () =>
    set({
      gameState: GAME_STATE.IDLE,
      clawDirection: { x: 0, z: 0 },
      toys: [],
      collection: null,
      cabinetTheme: DEFAULT_THEME,
      caughtSlotIndex: null,
      roundActive: false,
    }),
  }));
}

const globalForClawStore = globalThis as unknown as ClawStoreGlobal;

export const useClawStore = globalForClawStore.kidrewardsClawStore ?? createClawStore();
globalForClawStore.kidrewardsClawStore = useClawStore;
