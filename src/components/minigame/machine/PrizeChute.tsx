'use client';

import { useBox } from '@react-three/cannon';
import { CABINET, CHUTE_TARGET, COLLISION_GROUP } from '../game/config';
import { useClawStore } from '../game/store';
import { readToySlotIndex } from './readToySlotIndex';

function catchToyFromChute(event: { body?: { userData?: { id?: unknown } } | null }) {
  const toyId = readToySlotIndex(event);
  if (toyId == null) return;
  useClawStore.getState().markCaught(toyId);
}

const FENCE_MATERIAL = {
  color: '#ffffff',
  transparent: true,
  opacity: 0.3,
  transmission: 0.9,
  roughness: 0,
};

function Fence({
  position,
  args,
}: {
  position: [number, number, number];
  args: [number, number, number];
}) {
  useBox(() => ({
    type: 'Static',
    position,
    args,
  }));

  return (
    <mesh position={position} castShadow>
      <boxGeometry args={args} />
      <meshPhysicalMaterial {...FENCE_MATERIAL} />
    </mesh>
  );
}

export default function PrizeChute() {
  useBox(() => ({
    isTrigger: true,
    position: [CHUTE_TARGET.x, CABINET.triggerY, CHUTE_TARGET.z],
    args: [...CABINET.triggerArgs] as [number, number, number],
    collisionFilterMask: COLLISION_GROUP.TOY,
    onCollide: catchToyFromChute,
    onCollideBegin: catchToyFromChute,
  }));

  const fenceX = {
    position: [CABINET.fenceInnerX, CABINET.fenceY, CHUTE_TARGET.z] as [number, number, number],
    args: [CABINET.fenceThickness, CABINET.fenceHeight, CABINET.fenceLength] as [number, number, number],
  };
  const fenceZ = {
    position: [CHUTE_TARGET.x, CABINET.fenceY, CABINET.fenceInnerZ] as [number, number, number],
    args: [CABINET.fenceLength, CABINET.fenceHeight, CABINET.fenceThickness] as [number, number, number],
  };

  return (
    <group>
      <mesh position={[CHUTE_TARGET.x, CABINET.holeY, CHUTE_TARGET.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[CABINET.holeSize, CABINET.holeSize]} />
        <meshBasicMaterial color="#1a0b1c" />
      </mesh>
      <mesh
        position={[CHUTE_TARGET.x, CABINET.holeY, CHUTE_TARGET.z + CABINET.lipOffsetZ]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[CABINET.holeSize, CABINET.lipDepth]} />
        <meshBasicMaterial color="#ffd166" />
      </mesh>
      <Fence position={fenceX.position} args={fenceX.args} />
      <Fence position={fenceZ.position} args={fenceZ.args} />
    </group>
  );
}
