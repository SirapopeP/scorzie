'use client';

import { useFrame } from '@react-three/fiber';
import { useRef, type RefObject } from 'react';
import type { Mesh } from 'three';
import { setClawPose } from '../game/clawPose';
import { CLAW_ANCHOR_Y, GAME_STATE } from '../game/config';
import { createRoundState, integrateClawPose, stepRound } from '../game/round';
import { useClawStore } from '../game/store';

type MuscleApi = {
  setRestLength: (value: number) => void;
  setStiffness: (value: number) => void;
  setDamping: (value: number) => void;
};

function isHeld(direction: { x: number; z: number }) {
  return direction.x !== 0 || direction.z !== 0;
}

export function useClawRig({
  anchorApi,
  baseApi,
  springApi,
  muscleRefs,
  stringRef,
}: {
  anchorApi: { position: { set: (x: number, y: number, z: number) => void } };
  baseApi: { velocity: { set: (x: number, y: number, z: number) => void } };
  springApi: { setRestLength: (value: number) => void };
  muscleRefs: Array<RefObject<MuscleApi | null>>;
  stringRef: RefObject<Mesh | null>;
}) {
  const roundRef = useRef(createRoundState());

  useFrame((_, delta) => {
    const store = useClawStore.getState();
    let round = roundRef.current;
    if (round.gameState !== store.gameState) {
      round = { ...round, gameState: store.gameState };
    }

    let published = store.gameState;
    if (published === GAME_STATE.IDLE && isHeld(store.clawDirection)) {
      store.setGameState(GAME_STATE.MOVING);
      published = GAME_STATE.MOVING;
      round = { ...round, gameState: GAME_STATE.MOVING };
    }

    if (round.gameState === GAME_STATE.IDLE || round.gameState === GAME_STATE.MOVING) {
      round = {
        ...round,
        pose: integrateClawPose(round.pose, store.clawDirection, delta),
      };
    }

    const { state, effects } = stepRound(round, delta);
    roundRef.current = state;
    setClawPose(state.pose.x, state.pose.z);

    if (effects.muscle) {
      const { length, stiffness, damping } = effects.muscle;
      for (const muscleRef of muscleRefs) {
        const muscle = muscleRef.current;
        if (!muscle) continue;
        muscle.setRestLength(length);
        muscle.setStiffness(stiffness);
        muscle.setDamping(damping);
      }
    }
    if (effects.killVelocity) baseApi.velocity.set(0, 0, 0);
    if (effects.springLength != null) springApi.setRestLength(effects.springLength);

    anchorApi.position.set(state.pose.x, CLAW_ANCHOR_Y, state.pose.z);

    const string = stringRef.current;
    if (string) {
      string.position.set(state.pose.x, CLAW_ANCHOR_Y - state.restLength / 2, state.pose.z);
      string.scale.set(1, state.restLength, 1);
    }

    if (state.gameState === GAME_STATE.IDLE && isHeld(store.clawDirection)) {
      state.gameState = GAME_STATE.MOVING;
    }

    if (state.gameState !== published) {
      store.setGameState(state.gameState);
      store.setClawPosition(state.pose.x, state.pose.z);
    }
  });
}
